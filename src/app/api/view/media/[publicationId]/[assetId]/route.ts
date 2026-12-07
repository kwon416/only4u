import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorResponse, isUuid } from "@/lib/http/api";
import { PHOTO_BUCKET } from "@/lib/upload/paths";
import { readViewSession, viewCookieName } from "@/lib/view/session";
import { VIEW_UNAVAILABLE, viewSecret } from "@/lib/view/server";

// 수신 사진 프록시. 수신 세션 쿠키의 비밀값으로 요청마다 공개본 상태(삭제·만료·중지·교체 후 1시간)를 확인한 뒤 전달한다.
// 저장소 주소는 넘기지 않으며, 브라우저·중간 캐시에 남기지 않는다.
export async function GET(request: NextRequest, ctx: RouteContext<"/api/view/media/[publicationId]/[assetId]">) {
  const { publicationId, assetId } = await ctx.params;
  if (!isUuid(publicationId) || !isUuid(assetId)) return errorResponse(VIEW_UNAVAILABLE);
  const pub = publicationId.toLowerCase();
  const token = readViewSession(viewSecret(), pub, request.cookies.get(viewCookieName(pub))?.value, Date.now());
  if (!token) return errorResponse(VIEW_UNAVAILABLE);

  const db = createAdminClient();
  const { data, error } = await db.rpc("recipient_media_path", { p_token: token, p_publication_id: pub, p_asset_id: assetId.toLowerCase() });
  if (error) {
    console.error(`[view_media] db error code=${error.code ?? "unknown"}`);
    return errorResponse({ status: 502, code: "image_unavailable", message: "사진을 불러오지 못했어요. 다시 시도해 주세요.", retryable: true });
  }
  if (typeof data !== "string" || !data) return errorResponse(VIEW_UNAVAILABLE);

  const file = await db.storage.from(PHOTO_BUCKET).download(data);
  if (file.error || !file.data) {
    console.error("[view_media] download failed");
    return errorResponse({ status: 502, code: "image_unavailable", message: "사진을 불러오지 못했어요. 다시 시도해 주세요.", retryable: true });
  }
  return new Response(file.data.stream(), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(file.data.size),
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}
