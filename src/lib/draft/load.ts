import "server-only";
import { publishedIdsOrEmpty } from "./published-ids";
import { createAdminClient } from "@/lib/supabase/admin";
import type { GiftDraft } from "./types";
import { wrapOrDefault } from "./wrap";

// 제작자 본인의 초안과, 초안이 가리키는 사진의 처리 상태·크기를 함께 읽는다.
// 편집기 첫 화면(서버 컴포넌트)과 GET /api/gifts/[id]/draft가 같이 쓴다.

/** bytes: 올릴 때의 원본 크기(합계 60MB 확인용). 모르면 0 */
export type DraftAssetInfo = { state: string; width: number | null; height: number | null; bytes: number };

export type LoadedDraft = {
  giftId: string;
  status: string;
  revision: number;
  document: GiftDraft;
  draftExpiresAt: string;
  firstPublishedAt: string | null;
  expiresAt: string | null;
  isExpired: boolean;
  /** 현재 공개본이 만들어진 초안 revision. 발행 전이면 null. revision과 다르면 발행 뒤 고친 내용이 있다. */
  publishedRevision: number | null;
  /** assetId → 처리 상태·크기. 초안에 있지만 찾을 수 없는 사진은 빠진다. */
  assets: Record<string, DraftAssetInfo>;
  /** 현재 공개본에 들어간 사진 assetId. 발행 전이면 빈 배열. 재발행 때 사진 동의를 다시 물을지 정한다. */
  publishedAssetIds: string[];
};

type DbError = { code?: string; details?: string; message?: string };

export async function loadOwnerDraft(ownerId: string, giftId: string): Promise<{ draft: LoadedDraft | null; error: DbError | null }> {
  const db = createAdminClient();
  const { data, error } = await db.rpc("get_draft", { p_owner: ownerId, p_gift_id: giftId });
  if (error) return { draft: null, error };
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return { draft: null, error: null };

  const stored = row.document as GiftDraft;
  const document: GiftDraft = { ...stored, wrap: wrapOrDefault(stored.wrap) };
  // 만료된 선물은 DB가 빈 문서를 돌려주고 사진도 내주지 않는다(삭제만 할 수 있음). 사진 조회를 건너뛴다.
  const assetIds = row.is_expired ? [] : [...new Set((document.photos ?? []).map((p) => p.assetId))];
  const assets: Record<string, DraftAssetInfo> = {};
  const [published, ...results] = await Promise.all([
    db.rpc("get_published_asset_ids", { p_owner: ownerId, p_gift_id: giftId }),
    ...assetIds.map((id) => db.rpc("get_owner_asset", { p_owner: ownerId, p_asset_id: id })),
  ]);
  results.forEach((r, i) => {
    const a = !r.error && Array.isArray(r.data) ? r.data[0] : null;
    if (a) assets[assetIds[i]] = { state: a.state, width: a.width, height: a.height, bytes: typeof a.bytes === "number" ? a.bytes : 0 };
  });

  return {
    draft: {
      giftId: row.gift_id,
      status: row.status,
      revision: row.revision,
      document,
      draftExpiresAt: row.draft_expires_at,
      firstPublishedAt: row.first_published_at,
      expiresAt: row.expires_at,
      isExpired: row.is_expired,
      publishedRevision: row.published_revision ?? null,
      assets,
      publishedAssetIds: publishedIdsOrEmpty(published),
    },
    error: null,
  };
}
