import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse, errorResponse, ERRORS, isSameOrigin, isUuid, readJson } from "@/lib/http/api";
import { PHOTO_FILE } from "@/lib/draft/limits";
import { loadOwnerDraft } from "@/lib/draft/load";
import { parseDraftDocument } from "@/lib/draft/parse";
import { validateForPublish } from "@/lib/draft/validate";

const MAX_BODY_BYTES = 4 * 1024;

const PHOTOS_NOT_READY = {
  status: 422,
  code: "photos_not_ready",
  message: "처리가 끝나지 않았거나 다시 선택해야 하는 사진이 있어요. 사진을 확인한 뒤 다시 발행해 주세요.",
  retryable: false,
};

// 사진 원본 합계 60MB. 업로드 때 브라우저와 서버가 먼저 막지만, 발행 때 선택된 사진 전체로 한 번 더 확인한다.
const PHOTO_TOTAL_TOO_LARGE = {
  status: 422,
  code: "photo_total_too_large",
  message: "사진은 모두 합쳐 60MB까지 보낼 수 있어요. 사진을 빼거나 더 작은 사진으로 바꾼 뒤 다시 발행해 주세요.",
  retryable: false,
};

const PUBLISH_INVALID = {
  status: 422,
  code: "publish_invalid",
  message: "보내기 전에 채워야 할 내용이 있어요. 미리보기의 안내를 확인해 주세요.",
  retryable: false,
};

// 발행. 본문: { revision, idempotencyKey }
// - revision: 편집기가 마지막으로 저장에 성공한 초안 revision. 다르면 409(서버 revision 포함).
// - idempotencyKey: 같은 발행 시도의 재요청(중복 클릭·응답 유실)을 같은 결과로 만든다.
// 실패하면 기존 공개본과 링크는 그대로 유지된다(DB 함수가 한 트랜잭션으로 처리).
export async function POST(request: NextRequest, ctx: RouteContext<"/api/gifts/[id]/publish">) {
  if (!isSameOrigin(request)) return errorResponse(ERRORS.forbiddenOrigin);
  const { id } = await ctx.params;
  if (!isUuid(id)) return errorResponse(ERRORS.notFound);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const body = await readJson(request, MAX_BODY_BYTES);
  if (!body.ok) return errorResponse(ERRORS.badRequest);
  const input = (body.value ?? {}) as { revision?: unknown; idempotencyKey?: unknown };
  const revision = input.revision;
  const key = input.idempotencyKey;
  if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 1 || typeof key !== "string" || !isUuid(key)) {
    return errorResponse(ERRORS.badRequest);
  }

  const giftId = id.toLowerCase();
  const { draft, error: loadError } = await loadOwnerDraft(user.id, giftId);
  if (loadError) return dbErrorResponse("publish_load", loadError);
  if (!draft) return errorResponse(ERRORS.notFound);
  if (draft.revision !== revision) {
    return dbErrorResponse("publish", { code: "O4409", details: `current_revision=${draft.revision}` });
  }

  // 만료된 선물은 DB가 빈 문서를 돌려주므로(X16) 필수값 검사 전에 만료로 답한다.
  if (draft.isExpired) return dbErrorResponse("publish", { code: "O4410", message: "expired" });

  // 글자 수(사용자 인지 문자)·필수값은 서버에서 다시 검사한다. 소유권·사진 준비·revision은 DB 함수가 한 번 더 확인한다.
  const parsed = parseDraftDocument(draft.document);
  if (!parsed.ok) return errorResponse(PUBLISH_INVALID);
  const issues = validateForPublish(parsed.value);
  if (issues.length > 0) return errorResponse(PUBLISH_INVALID, { issues });
  if (parsed.value.photos.some((p) => draft.assets[p.assetId]?.state !== "ready")) return errorResponse(PHOTOS_NOT_READY);
  const totalBytes = parsed.value.photos.reduce((sum, p) => sum + (draft.assets[p.assetId]?.bytes ?? 0), 0);
  if (totalBytes > PHOTO_FILE.maxBytesTotal) return errorResponse(PHOTO_TOTAL_TOO_LARGE);

  const { data, error } = await createAdminClient().rpc("publish_gift", {
    p_owner: user.id,
    p_owner_is_anonymous: user.isAnonymous,
    p_gift_id: giftId,
    p_expected_revision: revision,
    p_idempotency_key: key.toLowerCase(),
  });
  if (error) {
    if (error.code === "O4422" && (error.message === "photos_not_ready" || error.message === "invalid_photo_count")) {
      return errorResponse(PHOTOS_NOT_READY);
    }
    if (error.code === "O4422" && error.message === "photo_total_limit") return errorResponse(PHOTO_TOTAL_TOO_LARGE);
    return dbErrorResponse("publish_gift", error);
  }
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return dbErrorResponse("publish_gift", null);

  // 공유 비밀값은 여기서 돌려주지 않는다. 공유 화면이 소유자 확인 뒤 따로 읽는다.
  return NextResponse.json({ publicationId: row.publication_id, expiresAt: row.expires_at, revision });
}
