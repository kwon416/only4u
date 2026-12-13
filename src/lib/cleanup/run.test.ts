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
    unusedAssetFilesFailed: 0,
    leftoverOriginals: 1,
    anonymousUsers: 1,
    errors: [],
    unfinished: false,
  });
  assert.deepEqual(calls.rpc.slice(0, 2), ["cleanup_superseded_publications", "cleanup_due_gifts"]);
  // 선물 폴더 파일 → 행 순서, 빈 폴더는 지우지 않음
  assert.deepEqual(calls.removed[0], ["originals/g1/x"]);
  assert.deepEqual(calls.removed[1], ["display/g1/x.webp"]);
  // 쓰지 않는 사진은 DB가 실제로 지운 a1의 파일만
  assert.deepEqual(calls.removed[2], ["originals/g9/a1", "display/g9/a1.webp", "display/g9/a1.thumb.webp"]);
  assert.deepEqual(calls.removed[3], ["originals/g8/a3"]);
  // 선물이 남은 사용자·최근 사용자는 남김
  assert.deepEqual(calls.deletedUsers, ["u-old"]);
});

test("정리: 선물 파일 삭제가 실패하면 행을 지우지 않고 다음 실행으로 미룬다", async () => {
  const { ports, calls } = fakePorts({ removeFiles: async () => false });
  const report = await runCleanup(ports, OPTIONS);
  assert.equal(report.purgedGifts, 1); // g2는 빈 폴더라 행 삭제
  assert.equal(report.giftsLeftForRetry, 1);
  assert.equal(calls.rpc.filter((f) => f === "purge_gift").length, 1);
  assert.equal(report.unusedAssetFilesFailed, 1);
  assert.equal(report.leftoverOriginals, 0);
  assert.ok(report.errors.includes("leftover_originals:remove_failed"));
  assert.ok(!calls.rpc.includes("mark_originals_deleted"));
});

test("정리: 폴더 목록을 못 읽으면 그 선물은 건너뛴다", async () => {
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
