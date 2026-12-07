import { type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse, errorResponse, ERRORS, isUuid } from "@/lib/http/api";
import { PHOTO_BUCKET } from "@/lib/upload/paths";

// 제작자 본인의 처리 완료 사진(편집기·미리보기용). 저장소 주소를 넘기지 않고 서버가 대신 전달한다.
// 요청마다 소유권과 선물 삭제 여부를 확인한다.
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/assets/[assetId]/image">) {
  const { assetId } = await ctx.params;
  if (!isUuid(assetId)) return errorResponse(ERRORS.notFound);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const db = createAdminClient();
  const { data, error } = await db.rpc("get_owner_asset", { p_owner: user.id, p_asset_id: assetId.toLowerCase() });
  if (error) return dbErrorResponse("get_owner_asset", error);
  const row = Array.isArray(data) ? data[0] : null;
  if (!row || row.state !== "ready" || !row.display_path) return errorResponse(ERRORS.notFound);

  const file = await db.storage.from(PHOTO_BUCKET).download(row.display_path);
  if (file.error || !file.data) {
    console.error("[asset_image] download failed");
    return errorResponse({ status: 502, code: "image_unavailable", message: "사진을 불러오지 못했어요. 다시 시도해 주세요.", retryable: true });
  }

  return new Response(file.data.stream(), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(file.data.size),
      "Cache-Control": "private, no-store",
    },
  });
}
