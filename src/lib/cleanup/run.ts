// 정리 작업 실행 순서. DB·저장소·인증 관리 호출은 주입받아 단위 테스트한다(서버 연결은 ./adapter.ts).
// 로그·결과에는 개수만 남기고 ID·경로·내용은 남기지 않는다.

import { thumbnailPath } from "../upload/paths.ts";

export type Rpc = (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string } | null }>;

export type CleanupPorts = {
  rpc: Rpc;
  /** 폴더 안 파일 이름(한 단계). 실패하면 null */
  listFolder: (folder: string) => Promise<string[] | null>;
  /** 파일 삭제. 없는 파일은 성공으로 본다. 실패하면 false */
  removeFiles: (paths: string[]) => Promise<boolean>;
  /** 익명 사용자 목록(id, 마지막 로그인 또는 가입 시각). 실패하면 null */
  listAnonymousUsers: () => Promise<Array<{ id: string; lastSeenAt: string }> | null>;
  deleteUser: (id: string) => Promise<boolean>;
  now: () => number;
};

export type CleanupOptions = {
  /** 이 시각(ms)이 지나면 새 단계를 시작하지 않는다(함수 실행 시간 제한 대비). 남은 것은 다음 실행이 이어서 한다. */
  deadline: number;
  batch: number;
  /** 선물이 없고 이 기간 동안 쓰지 않은 익명 사용자를 지운다 */
  anonymousIdleMs: number;
};

// 한 번 실행에서 삭제 대기열을 비우는 최대 묶음 수(묶음당 options.batch개 경로).
const STORAGE_DELETE_ROUNDS = 5;

export type CleanupReport = {
  supersededPublications: number;
  purgedGifts: number;
  giftsLeftForRetry: number;
  unusedAssets: number;
  /** 삭제 대기열에서 이번에 지운 파일 경로 수 */
  unusedAssetFilesDeleted: number;
  /** 이번 파일 삭제가 실패해 대기열에 남은 경로 수 */
  unusedAssetFilesFailed: number;
  /** 자동 재시도 상한에 도달해 대기열에 남은 경로 수(null이면 집계하지 못함) */
  unusedAssetFilesExhausted: number | null;
  leftoverOriginals: number;
  expiredClaims: number;
  anonymousUsers: number;
  errors: string[];
  unfinished: boolean;
};

const rows = <T>(data: unknown): T[] => (Array.isArray(data) ? (data as T[]) : []);

export async function runCleanup(ports: CleanupPorts, options: CleanupOptions): Promise<CleanupReport> {
  const report: CleanupReport = {
    supersededPublications: 0,
    purgedGifts: 0,
    giftsLeftForRetry: 0,
    unusedAssets: 0,
    unusedAssetFilesDeleted: 0,
    unusedAssetFilesFailed: 0,
    unusedAssetFilesExhausted: null,
    leftoverOriginals: 0,
    expiredClaims: 0,
    anonymousUsers: 0,
    errors: [],
    unfinished: false,
  };
  const timeLeft = () => {
    if (ports.now() < options.deadline) return true;
    report.unfinished = true;
    return false;
  };
  const fail = (step: string, error: { code?: string } | null) => report.errors.push(`${step}:${error?.code ?? "unknown"}`);

  // 1) 교체된 지 1시간 지난 공개본
  {
    const { data, error } = await ports.rpc("cleanup_superseded_publications");
    if (error) fail("superseded", error);
    else report.supersededPublications = typeof data === "number" ? data : 0;
  }

  // 2) 삭제·만료 선물: 선물 폴더의 파일을 모두 지운 뒤 행을 지운다. 파일 삭제가 실패하면 행을 남겨 다음 실행이 다시 한다.
  if (timeLeft()) {
    const { data, error } = await ports.rpc("cleanup_due_gifts", { p_limit: options.batch });
    if (error) fail("due_gifts", error);
    for (const { gift_id: giftId } of rows<{ gift_id: string }>(data)) {
      if (!timeLeft()) break;
      let filesGone = true;
      for (const folder of [`originals/${giftId}`, `display/${giftId}`]) {
        const names = await ports.listFolder(folder);
        if (names === null || (names.length > 0 && !(await ports.removeFiles(names.map((n) => `${folder}/${n}`))))) {
          filesGone = false;
          break;
        }
      }
      if (!filesGone) {
        report.giftsLeftForRetry += 1;
        continue;
      }
      const purged = await ports.rpc("purge_gift", { p_gift_id: giftId });
      if (purged.error) fail("purge_gift", purged.error);
      else if (purged.data === true) report.purgedGifts += 1;
    }
  }

  // 3) 쓰지 않는 사진: 행을 지우면서 DB가 그 파일 경로를 삭제 대기열에 남긴다(그사이 다시 쓰이게 된 사진은 DB가 남김).
  if (timeLeft()) {
    const { data, error } = await ports.rpc("cleanup_unused_assets", { p_limit: options.batch });
    if (error) fail("unused_assets", error);
    const candidates = rows<{ asset_id: string }>(data);
    if (candidates.length > 0) {
      const deleted = await ports.rpc("delete_unused_assets", { p_asset_ids: candidates.map((c) => c.asset_id) });
      if (deleted.error) fail("delete_unused_assets", deleted.error);
      else report.unusedAssets = rows<{ asset_id: string }>(deleted.data).length;
    }
  }

  // 3-2) 파일 삭제 대기열: 파일을 지운 뒤에만 경로를 대기열에서 뺀다. 상한까지 자동 재시도한다.
  //      사진 한 장이 경로 2개(원본·표시용)를 남기므로 한 묶음으로는 쌓이는 속도를 못 따라간다.
  //      시간이 남고 묶음이 가득 차 있으면 계속 비운다(실패하면 멈춘다).
  for (let round = 0; round < STORAGE_DELETE_ROUNDS && timeLeft(); round++) {
    const { data, error } = await ports.rpc("list_storage_deletes", { p_limit: options.batch });
    if (error) {
      fail("storage_deletes", error);
      break;
    }
    const queued = rows<{ path: string }>(data).map((r) => r.path);
    if (queued.length === 0) break;
    // 썸네일은 DB에 기록하지 않으므로 표시용 경로에서 만들어 함께 지운다.
    const files = queued.flatMap((p) => (p.startsWith("display/") ? [p, thumbnailPath(p)] : [p]));
    if (!(await ports.removeFiles(files))) {
      report.unusedAssetFilesFailed += queued.length;
      report.errors.push("storage_deletes:remove_failed");
      break;
    }
    const acked = await ports.rpc("ack_storage_deletes", { p_paths: queued });
    if (acked.error) {
      fail("ack_storage_deletes", acked.error);
      break;
    }
    report.unusedAssetFilesDeleted += typeof acked.data === "number" ? acked.data : 0;
    if (queued.length < options.batch) break;
  }
  if (timeLeft()) {
    const { data, error } = await ports.rpc("count_exhausted_storage_deletes");
    if (error) fail("exhausted_storage_deletes", error);
    else report.unusedAssetFilesExhausted = typeof data === "number" ? data : null;
  }

  // 4) 변환 뒤 남은 원본
  if (timeLeft()) {
    const { data, error } = await ports.rpc("cleanup_leftover_originals", { p_limit: options.batch });
    if (error) fail("leftover_originals", error);
    const leftovers = rows<{ asset_id: string; original_path: string }>(data);
    if (leftovers.length > 0 && (await ports.removeFiles(leftovers.map((l) => l.original_path)))) {
      const marked = await ports.rpc("mark_originals_deleted", { p_asset_ids: leftovers.map((l) => l.asset_id) });
      if (marked.error) fail("mark_originals", marked.error);
      else report.leftoverOriginals = typeof marked.data === "number" ? marked.data : 0;
    } else if (leftovers.length > 0) {
      report.errors.push("leftover_originals:remove_failed");
    }
  }

  // 5) 만료된 구글 저장(이전) 토큰 해시. 유효한 토큰은 DB가 남긴다.
  if (timeLeft()) {
    const { data, error } = await ports.rpc("cleanup_expired_owner_claims");
    if (error) fail("expired_claims", error);
    else report.expiredClaims = typeof data === "number" ? data : 0;
  }

  // 6) 선물이 없고 오래 쓰지 않은 익명 사용자. 관리 권한만 있는 빈 계정이므로 지워도 잃는 내용이 없다.
  if (timeLeft()) {
    const users = await ports.listAnonymousUsers();
    if (users === null) {
      report.errors.push("anonymous_users:list_failed");
    } else {
      const idleBefore = ports.now() - options.anonymousIdleMs;
      const idle = users.filter((u) => Date.parse(u.lastSeenAt) < idleBefore).slice(0, options.batch);
      if (idle.length > 0) {
        const owners = await ports.rpc("owners_with_gifts", { p_owners: idle.map((u) => u.id) });
        if (owners.error) {
          fail("owners_with_gifts", owners.error);
        } else {
          const keep = new Set(rows<{ owner_id: string }>(owners.data).map((o) => o.owner_id));
          for (const user of idle) {
            if (keep.has(user.id)) continue;
            if (!timeLeft()) break;
            if (await ports.deleteUser(user.id)) report.anonymousUsers += 1;
            else report.errors.push("anonymous_users:delete_failed");
          }
        }
      }
    }
  }

  return report;
}
