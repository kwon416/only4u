import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { PHOTO_BUCKET } from "@/lib/upload/paths";
import type { CleanupPorts } from "./run";

const REMOVE_CHUNK = 500;
const USER_PAGES = 10;
const USER_PAGE_SIZE = 1000;

// 정리 실행기를 실제 Supabase(DB 함수·비공개 저장소·인증 관리)에 연결한다.
export function supabaseCleanupPorts(): CleanupPorts {
  const db = createAdminClient();
  const bucket = db.storage.from(PHOTO_BUCKET);

  return {
    rpc: async (fn, args) => {
      const { data, error } = await db.rpc(fn, args ?? {});
      return { data, error };
    },
    listFolder: async (folder) => {
      const names: string[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await bucket.list(folder, { limit: 1000, offset });
        if (error || !data) return null;
        // 하위 폴더(id 없음)는 만들지 않으므로 파일만 모은다.
        names.push(...data.filter((entry) => entry.id !== null).map((entry) => entry.name));
        if (data.length < 1000) return names;
      }
    },
    removeFiles: async (paths) => {
      for (let i = 0; i < paths.length; i += REMOVE_CHUNK) {
        const { error } = await bucket.remove(paths.slice(i, i + REMOVE_CHUNK));
        if (error) return false;
      }
      return true;
    },
    listAnonymousUsers: async () => {
      const users: Array<{ id: string; lastSeenAt: string }> = [];
      for (let page = 1; page <= USER_PAGES; page++) {
        const { data, error } = await db.auth.admin.listUsers({ page, perPage: USER_PAGE_SIZE });
        if (error) return null;
        for (const u of data.users) {
          if (!u.is_anonymous) continue;
          // 토큰 갱신만으로는 last_sign_in_at이 바뀌지 않으므로 updated_at과 비교해 더 늦은 시각을 쓴다.
          const seen = [u.last_sign_in_at, u.updated_at, u.created_at].filter((v): v is string => typeof v === "string");
          users.push({ id: u.id, lastSeenAt: seen.sort().at(-1) ?? u.created_at });
        }
        if (data.users.length < USER_PAGE_SIZE) break;
      }
      return users;
    },
    // 선물 행이 남은 사용자는 DB 외래 키(on delete restrict)가 삭제를 막는다.
    deleteUser: async (id) => !(await db.auth.admin.deleteUser(id)).error,
    now: () => Date.now(),
  };
}
