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

export type CleanupReport = {
  supersededPublications: number;
  purgedGifts: number;
  giftsLeftForRetry: number;
  unusedAssets: number;
  unusedAssetFilesFailed: number;
  leftoverOriginals: number;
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
    unusedAssetFilesFailed: 0,
    leftoverOriginals: 0,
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

  // 3) 쓰지 않는 사진: 행을 먼저 지우고(다시 쓰이게 된 것은 DB가 남김) 실제로 지운 사진의 파일만 지운다.
  if (timeLeft()) {
    const { data, error } = await ports.rpc("cleanup_unused_assets", { p_limit: options.batch });
    if (error) fail("unused_assets", error);
    const candidates = rows<{ asset_id: string; paths: string[] | null }>(data);
    if (candidates.length > 0) {
      const deleted = await ports.rpc("delete_unused_assets", { p_asset_ids: candidates.map((c) => c.asset_id) });
      if (deleted.error) fail("delete_unused_assets", deleted.error);
      const gone = new Set(rows<{ asset_id: string }>(deleted.data).map((r) => r.asset_id));
      // 썸네일은 DB에 기록하지 않으므로 표시용 경로에서 만들어 함께 지운다.
      const paths = candidates
        .filter((c) => gone.has(c.asset_id))
        .flatMap((c) => c.paths ?? [])
        .flatMap((p) => (p.startsWith("display/") ? [p, thumbnailPath(p)] : [p]));
      report.unusedAssets = gone.size;
      // 실패해 남은 파일은 선물이 영구 삭제될 때 선물 폴더 단위로 지워진다.
      if (paths.length > 0 && !(await ports.removeFiles(paths))) report.unusedAssetFilesFailed = gone.size;
    }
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

  // 5) 선물이 없고 오래 쓰지 않은 익명 사용자. 관리 권한만 있는 빈 계정이므로 지워도 잃는 내용이 없다.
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
