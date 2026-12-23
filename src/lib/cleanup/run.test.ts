import { test } from "node:test";
import assert from "node:assert/strict";
import { runCleanup, type CleanupPorts } from "./run.ts";

const NOW = Date.UTC(2026, 11, 24, 18);
const DAY = 24 * 60 * 60 * 1000;

type Calls = { rpc: string[]; removed: string[][]; deletedUsers: string[] };

function fakePorts(overrides: Partial<CleanupPorts> & { rpcData?: Record<string, unknown>; files?: Record<string, string[]> } = {}) {
  const calls: Calls = { rpc: [], removed: [], deletedUsers: [] };
  const rpcData: Record<string, unknown> = {
    cleanup_superseded_publications: 2,
    cleanup_due_gifts: [{ gift_id: "g1" }, { gift_id: "g2" }],
    purge_gift: true,
    cleanup_unused_assets: [
      { asset_id: "a1", paths: ["originals/g9/a1", "display/g9/a1.webp"] },
      { asset_id: "a2", paths: ["originals/g9/a2"] },
    ],
    delete_unused_assets: [{ asset_id: "a1" }],
    // DB가 a1을 지우면서 대기열에 넣은 경로
    list_storage_deletes: [{ path: "originals/g9/a1" }, { path: "display/g9/a1.webp" }],
    ack_storage_deletes: 2,
    count_exhausted_storage_deletes: 0,
    cleanup_expired_owner_claims: 3,
    cleanup_leftover_originals: [{ asset_id: "a3", original_path: "originals/g8/a3" }],
    mark_originals_deleted: 1,
    owners_with_gifts: [{ owner_id: "u-has-gift" }],
    ...overrides.rpcData,
  };
  const files: Record<string, string[]> = {
    "originals/g1": ["x"],
    "display/g1": ["x.webp"],
    "originals/g2": [],
    "display/g2": [],
    ...overrides.files,
  };
  const ports: CleanupPorts = {
    rpc: async (fn) => {
      calls.rpc.push(fn);
      return { data: rpcData[fn] ?? null, error: null };
    },
    listFolder: async (folder) => files[folder] ?? [],
    removeFiles: async (paths) => {
      calls.removed.push(paths);
      return true;
    },
    listAnonymousUsers: async () => [
      { id: "u-old", lastSeenAt: new Date(NOW - 10 * DAY).toISOString() },
      { id: "u-has-gift", lastSeenAt: new Date(NOW - 10 * DAY).toISOString() },
      { id: "u-recent", lastSeenAt: new Date(NOW - DAY).toISOString() },
    ],
    deleteUser: async (id) => {
      calls.deletedUsers.push(id);
      return true;
    },
    now: () => NOW,
    ...overrides,
  };
  return { ports, calls };
}

const OPTIONS = { deadline: NOW + 60_000, batch: 100, anonymousIdleMs: 7 * DAY };

test("정리: 전체 순서와 개수", async () => {
  const { ports, calls } = fakePorts();
  const report = await runCleanup(ports, OPTIONS);
  assert.deepEqual(report, {
    supersededPublications: 2,
    purgedGifts: 2,
    giftsLeftForRetry: 0,
    unusedAssets: 1,
    unusedAssetFilesDeleted: 2,
    unusedAssetFilesFailed: 0,
    unusedAssetFilesExhausted: 0,
    leftoverOriginals: 1,
    expiredClaims: 3,
    anonymousUsers: 1,
    errors: [],
    unfinished: false,
  });
  assert.deepEqual(calls.rpc.slice(0, 2), ["cleanup_superseded_publications", "cleanup_due_gifts"]);
  // 선물 폴더 파일 → 행 순서, 빈 폴더는 지우지 않음
  assert.deepEqual(calls.removed[0], ["originals/g1/x"]);
  assert.deepEqual(calls.removed[1], ["display/g1/x.webp"]);
  // 쓰지 않는 사진은 DB가 대기열에 넣은 a1의 파일만(썸네일 포함), 지운 뒤에 대기열에서 뺀다
  assert.deepEqual(calls.removed[2], ["originals/g9/a1", "display/g9/a1.webp", "display/g9/a1.thumb.webp"]);
  assert.deepEqual(calls.removed[3], ["originals/g8/a3"]);
  // 선물이 남은 사용자·최근 사용자는 남김
  assert.deepEqual(calls.deletedUsers, ["u-old"]);
});

test("정리: 카드 파일 삭제가 실패하면 행을 지우지 않고 다음 실행으로 미룬다", async () => {
  const { ports, calls } = fakePorts({ removeFiles: async () => false });
  const report = await runCleanup(ports, OPTIONS);
  assert.equal(report.purgedGifts, 1); // g2는 빈 폴더라 행 삭제
  assert.equal(report.giftsLeftForRetry, 1);
  assert.equal(calls.rpc.filter((f) => f === "purge_gift").length, 1);
  assert.equal(report.unusedAssetFilesFailed, 2);
  assert.equal(report.unusedAssetFilesDeleted, 0);
  assert.equal(report.unusedAssetFilesExhausted, 0);
  assert.ok(!calls.rpc.includes("ack_storage_deletes"));
  assert.ok(report.errors.includes("storage_deletes:remove_failed"));
  assert.equal(report.leftoverOriginals, 0);
  assert.ok(report.errors.includes("leftover_originals:remove_failed"));
  assert.ok(!calls.rpc.includes("mark_originals_deleted"));
});

test("정리: 폴더 목록을 못 읽으면 그 카드는 건너뛴다", async () => {
  const { ports } = fakePorts({ listFolder: async (f) => (f.endsWith("g1") ? null : []) });
  const report = await runCleanup(ports, OPTIONS);
  assert.equal(report.purgedGifts, 1);
  assert.equal(report.giftsLeftForRetry, 1);
});

test("정리: 시간이 다 되면 새 단계를 시작하지 않고 unfinished로 알린다", async () => {
  let t = NOW;
  const { ports, calls } = fakePorts({ now: () => (t += 20_000) });
  const report = await runCleanup(ports, { ...OPTIONS, deadline: NOW + 50_000 });
  assert.equal(report.unfinished, true);
  assert.equal(report.unusedAssetFilesExhausted, null);
  assert.ok(!calls.rpc.includes("cleanup_leftover_originals"));
  assert.deepEqual(calls.deletedUsers, []);
});

test("정리: DB 오류는 코드만 기록하고 다음 단계를 계속한다", async () => {
  const { ports } = fakePorts();
  const base = ports.rpc;
  ports.rpc = async (fn, args) => (fn === "cleanup_due_gifts" ? { data: null, error: { code: "XX000" } } : base(fn, args));
  const report = await runCleanup(ports, OPTIONS);
  assert.deepEqual(report.errors, ["due_gifts:XX000"]);
  assert.equal(report.unusedAssets, 1);
  assert.equal(report.anonymousUsers, 1);
});

test("정리: 익명 사용자 목록 실패·삭제 실패를 기록한다", async () => {
  const { ports } = fakePorts({ listAnonymousUsers: async () => null });
  assert.ok((await runCleanup(ports, OPTIONS)).errors.includes("anonymous_users:list_failed"));
  const second = fakePorts({ deleteUser: async () => false });
  const report = await runCleanup(second.ports, OPTIONS);
  assert.equal(report.anonymousUsers, 0);
  assert.ok(report.errors.includes("anonymous_users:delete_failed"));
});

test("정리: 사진 파일 삭제가 실패해도 경로를 잃지 않고 다음 실행에서 다시 지운다", async () => {
  // DB 대기열을 흉내: ack된 경로만 빠진다
  const queue = new Set<string>();
  let removeOk = false;
  const removeCalls: string[][] = [];
  const make = () =>
    fakePorts({
      rpcData: { cleanup_due_gifts: [], cleanup_leftover_originals: [] },
      removeFiles: async (paths) => {
        removeCalls.push(paths);
        return removeOk;
      },
    });
  const wire = (ports: CleanupPorts, firstRun: boolean) => {
    const base = ports.rpc;
    ports.rpc = async (fn, args) => {
      if (fn === "cleanup_unused_assets") return { data: firstRun ? [{ asset_id: "a1" }] : [], error: null };
      if (fn === "delete_unused_assets") {
        queue.add("originals/g9/a1");
        queue.add("display/g9/a1.webp");
        return { data: [{ asset_id: "a1" }], error: null };
      }
      if (fn === "list_storage_deletes") return { data: [...queue].map((path) => ({ path })), error: null };
      if (fn === "ack_storage_deletes") {
        const paths = (args?.p_paths as string[]) ?? [];
        paths.forEach((p) => queue.delete(p));
        return { data: paths.length, error: null };
      }
      return base(fn, args);
    };
  };

  const first = make();
  wire(first.ports, true);
  const r1 = await runCleanup(first.ports, OPTIONS);
  assert.equal(r1.unusedAssets, 1);
  assert.equal(r1.unusedAssetFilesFailed, 2);
  assert.ok(r1.errors.includes("storage_deletes:remove_failed"));
  assert.equal(queue.size, 2);

  removeOk = true;
  const second = make();
  wire(second.ports, false);
  const r2 = await runCleanup(second.ports, OPTIONS);
  assert.equal(r2.unusedAssets, 0);
  assert.equal(r2.unusedAssetFilesDeleted, 2);
  assert.deepEqual(r2.errors, []);
  assert.equal(queue.size, 0);
  // 두 번째 실행에서 실제로 같은 파일을 다시 지웠다
  const photoRemovals = removeCalls.filter((c) => c.includes("display/g9/a1.webp"));
  assert.equal(photoRemovals.length, 2);
  assert.deepEqual(photoRemovals[1], ["originals/g9/a1", "display/g9/a1.webp", "display/g9/a1.thumb.webp"]);
});

test("정리: 삭제 대기열이 한 묶음보다 많으면 시간이 남는 동안 여러 묶음을 비운다", async () => {
  // 사진 한 장이 경로 2개를 남기므로 batch개 사진을 지우면 경로는 2×batch개가 쌓인다.
  const queue = Array.from({ length: 250 }, (_, i) => `originals/g9/a${i}`);
  const { ports } = fakePorts({ rpcData: { cleanup_due_gifts: [], cleanup_unused_assets: [], cleanup_leftover_originals: [] } });
  const base = ports.rpc;
  const listed: number[] = [];
  ports.rpc = async (fn, args) => {
    if (fn === "list_storage_deletes") {
      const batch = queue.slice(0, Number(args?.p_limit));
      listed.push(batch.length);
      return { data: batch.map((path) => ({ path })), error: null };
    }
    if (fn === "ack_storage_deletes") {
      const paths = new Set((args?.p_paths as string[]) ?? []);
      const before = queue.length;
      queue.splice(0, queue.length, ...queue.filter((p) => !paths.has(p)));
      return { data: before - queue.length, error: null };
    }
    return base(fn, args);
  };
  const report = await runCleanup(ports, OPTIONS);
  assert.deepEqual(listed, [100, 100, 50]);
  assert.equal(report.unusedAssetFilesDeleted, 250);
  assert.equal(queue.length, 0);
  assert.deepEqual(report.errors, []);
});

test("정리: 자동 재시도 상한에 도달한 경로는 집계하고 결과에 원문을 남기지 않는다", async () => {
  const { ports, calls } = fakePorts({
    rpcData: { list_storage_deletes: [], count_exhausted_storage_deletes: 3 },
  });
  const report = await runCleanup(ports, OPTIONS);
  assert.equal(report.unusedAssetFilesExhausted, 3);
  assert.equal(report.unusedAssetFilesFailed, 0);
  assert.equal(report.unusedAssetFilesDeleted, 0);
  assert.ok(!calls.rpc.includes("ack_storage_deletes"));
  assert.ok(calls.rpc.includes("count_exhausted_storage_deletes"));
  assert.deepEqual(report.errors, []);
  assert.doesNotMatch(JSON.stringify(report), /originals\/|display\//);
});

test("정리: 대기열 집계 실패는 코드만 기록하고 나머지 정리를 계속한다", async () => {
  const { ports } = fakePorts();
  const base = ports.rpc;
  ports.rpc = async (fn, args) => fn === "count_exhausted_storage_deletes"
    ? { data: null, error: { code: "XX000" } }
    : base(fn, args);
  const report = await runCleanup(ports, OPTIONS);
  assert.equal(report.unusedAssetFilesExhausted, null);
  assert.equal(report.leftoverOriginals, 1);
  assert.deepEqual(report.errors, ["exhausted_storage_deletes:XX000"]);
});

test("정리: 삭제 대기열은 최대 5묶음만 처리하고 삭제 실패 시에는 즉시 멈춘다", async () => {
  for (const removeOk of [true, false]) {
    const { ports, calls } = fakePorts({
      rpcData: {
        cleanup_due_gifts: [], cleanup_unused_assets: [], cleanup_leftover_originals: [],
        list_storage_deletes: Array.from({ length: OPTIONS.batch }, (_, i) => ({ path: `originals/g9/a${i}` })),
        ack_storage_deletes: OPTIONS.batch, count_exhausted_storage_deletes: 1,
      },
      removeFiles: async () => removeOk,
    });
    const report = await runCleanup(ports, OPTIONS);
    assert.equal(calls.rpc.filter((fn) => fn === "list_storage_deletes").length, removeOk ? 5 : 1);
    assert.equal(report.unusedAssetFilesDeleted, removeOk ? 5 * OPTIONS.batch : 0);
    assert.equal(report.unusedAssetFilesFailed, removeOk ? 0 : OPTIONS.batch);
    assert.equal(report.unusedAssetFilesExhausted, 1);
  }
});
