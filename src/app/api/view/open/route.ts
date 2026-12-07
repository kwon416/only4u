import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorResponse } from "@/lib/http/api";
import { giftFromSnapshot } from "@/lib/view/gift";
import { createViewSession, VIEW_SESSION_SECONDS, viewCookieName, viewCookiePath } from "@/lib/view/session";
import { readViewRequest, VIEW_SERVER_ERROR, VIEW_UNAVAILABLE, viewSecret } from "@/lib/view/server";

// “선물 열기”: 지금 공개본의 사진·편지·힌트를 돌려주고, 이 공개본의 사진을 받을 수신 세션 쿠키(최대 1시간)를 만든다.
// 재발행돼도 연 시점의 공개본에 고정되며, 교체 후 1시간이 지나거나 삭제·만료·중지되면 DB가 차단한다.
export async function POST(request: NextRequest) {
  const input = await readViewRequest(request);
  if ("response" in input) return input.response;

  const db = createAdminClient();
  const pub = await db.rpc("recipient_publication", { p_token: input.token });
  if (pub.error) {
    console.error(`[view_open] db error code=${pub.error.code ?? "unknown"}`);
    return errorResponse(VIEW_SERVER_ERROR);
  }
  const row = Array.isArray(pub.data) ? pub.data[0] : null;
  if (!row) return errorResponse(VIEW_UNAVAILABLE);
  const publicationId: string = row.publication_id;

  const sizes = await db.rpc("recipient_asset_sizes", { p_token: input.token, p_publication_id: publicationId });
  if (sizes.error) {
    console.error(`[view_open] sizes db error code=${sizes.error.code ?? "unknown"}`);
    return errorResponse(VIEW_SERVER_ERROR);
  }
  const sizeMap = new Map<string, { width: number; height: number }>(
    ((sizes.data ?? []) as Array<{ asset_id: string; width: number; height: number }>).map((s) => [s.asset_id, { width: s.width, height: s.height }]),
  );
  const gift = giftFromSnapshot(row.snapshot ?? {}, publicationId, sizeMap);
  if (gift.photos.length === 0) return errorResponse(VIEW_UNAVAILABLE);

  const response = NextResponse.json({ gift });
  response.cookies.set(viewCookieName(publicationId), createViewSession(viewSecret(), publicationId, input.token, Date.now()), {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "strict",
    path: viewCookiePath(publicationId),
    maxAge: VIEW_SESSION_SECONDS,
  });
  return response;
}
