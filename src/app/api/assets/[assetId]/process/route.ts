import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { dbErrorResponse, errorResponse, ERRORS, isSameOrigin, isUuid } from "@/lib/http/api";
import { photoFailure } from "@/lib/upload/messages";
import { processUploadedAsset } from "@/lib/upload/server";

// 사진 처리(디코딩 30초 제한 + 다운로드·업로드 여유)
export const maxDuration = 60;

// 원본 업로드가 끝난 뒤 호출한다. 처리에 성공하면 { state: "ready", width, height },
// 사진 자체의 문제면 { state: "rejected", code, message, next } (200).
// 같은 사진을 다시 처리하지 않는다. 재시도는 새 업로드 자리부터 다시 시작한다.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/assets/[assetId]/process">) {
  if (!isSameOrigin(request)) return errorResponse(ERRORS.forbiddenOrigin);
  const { assetId } = await ctx.params;
  if (!isUuid(assetId)) return errorResponse(ERRORS.notFound);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const outcome = await processUploadedAsset(user.id, assetId.toLowerCase());
  if (outcome.kind === "db_error") {
    if (outcome.error.code === "O4409") {
      return errorResponse({
        status: 409,
        code: "asset_not_pending",
        message: "이미 처리했거나 처리 중인 사진이에요. 잠시 후에도 그대로면 사진을 다시 올려 주세요.",
        retryable: false,
      });
    }
    return dbErrorResponse("process_asset", outcome.error);
  }
  if (outcome.kind === "rejected") {
    const f = photoFailure(outcome.code);
    return NextResponse.json({ state: "rejected", code: f.code, message: f.message, next: f.next });
  }
  return NextResponse.json({ state: "ready", width: outcome.width, height: outcome.height });
}
