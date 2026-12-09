import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse, errorResponse, ERRORS, isSameOrigin, isUuid, readJson } from "@/lib/http/api";
import { allowByIp } from "@/lib/http/rate-limit";
import { PHOTO_FILE } from "@/lib/draft/limits";
import { photoFailure, type PhotoFailureCode } from "@/lib/upload/messages";
import { PHOTO_BUCKET } from "@/lib/upload/paths";
import { parseUsageBytes, storageLimitBytes } from "../../../../scripts/ops/storage-limit.mjs";

// IP당 한 시간에 만들 수 있는 업로드 자리 수(재시도 포함). 선물당 하루 40회 제한은 DB가 따로 건다.
// 이동통신망은 여러 사용자가 같은 공인 IP를 쓰므로(CGNAT) 사용자 1명 기준보다 넉넉하게 둔다.
const UPLOADS_PER_IP_PER_HOUR = 300;

function photoError(status: number, code: PhotoFailureCode) {
  const f = photoFailure(code);
  return NextResponse.json({ code: f.code, message: f.message, next: f.next, retryable: f.next === "retry" }, { status });
}

// 사진 업로드 자리를 만들고 원본을 올릴 서명 URL을 돌려준다.
// 요청: { giftId, mime, bytes }  응답: { assetId, uploadUrl }
// 서명 URL에는 일회용 토큰이 들어 있으므로 로그에 남기지 않는다.
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse(ERRORS.forbiddenOrigin);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const body = await readJson(request, 1024);
  if (!body.ok || !body.value || typeof body.value !== "object") return errorResponse(ERRORS.badRequest);
  const { giftId, mime, bytes } = body.value as { giftId?: unknown; mime?: unknown; bytes?: unknown };
  if (typeof giftId !== "string" || !isUuid(giftId)) return errorResponse(ERRORS.notFound);
  if (typeof mime !== "string" || !(PHOTO_FILE.acceptedMimeTypes as readonly string[]).includes(mime)) {
    return photoError(422, "unsupported_type");
  }
  if (typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes <= 0) return errorResponse(ERRORS.badRequest);
  if (bytes > PHOTO_FILE.maxBytesPerFile) return photoError(413, "too_large");

  if (!(await allowByIp(request, "upload", UPLOADS_PER_IP_PER_HOUR, 3600))) return photoError(429, "rate_limited");

  const db = createAdminClient();
  let usage: bigint | null = null;
  try {
    const result = await db.rpc("photo_storage_usage");
    if (!result.error) usage = parseUsageBytes(result.data);
  } catch {
    // 조회가 안 돼도 업로드는 진행한다. 예외 원문은 로그에 남기지 않는다.
  }
  if (usage === null) {
    console.warn("[photo_storage_usage] 사용량 조회 실패");
  } else if (usage + BigInt(bytes) > BigInt(storageLimitBytes(process.env.PHOTO_STORAGE_LIMIT_BYTES))) {
    return photoError(503, "storage_full");
  }

  const { data, error } = await db.rpc("create_asset", {
    p_owner: user.id,
    p_gift_id: giftId.toLowerCase(),
    p_mime: mime,
    p_bytes: bytes,
  });
  if (error) {
    if (error.code === "O4429" && error.message === "upload_total_limit") return photoError(429, "total_too_large");
    if (error.code === "O4429" && error.message === "upload_rate_limit") return photoError(429, "rate_limited");
    return dbErrorResponse("create_asset", error);
  }
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return dbErrorResponse("create_asset", null);

  const signed = await db.storage.from(PHOTO_BUCKET).createSignedUploadUrl(row.original_path);
  if (signed.error || !signed.data) {
    console.error("[create_asset] signed upload url failed");
    return photoError(503, "upload_failed");
  }

  return NextResponse.json({ assetId: row.asset_id, uploadUrl: signed.data.signedUrl }, { status: 201 });
}
