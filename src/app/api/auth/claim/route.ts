import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { CLAIM_COOKIE, CLAIM_COOKIE_PATH, CLAIM_MAX_AGE_SECONDS, CLAIM_NEXT_COOKIE, hashClaimToken, newClaimToken } from "@/lib/auth/owner-claim";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse, errorResponse, ERRORS, isSameOrigin, readJson } from "@/lib/http/api";
import { safeNextPath } from "@/lib/safe-redirect";

// 구글로 저장하기 준비: 익명 세션의 선물을 로그인 직후 옮길 수 있도록 1회용 토큰을 만든다.
// 브라우저는 이 응답 뒤에 구글 로그인으로 이동하고, /auth/callback이 쿠키의 토큰으로 선물을 옮긴다.
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse(ERRORS.forbiddenOrigin);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);
  if (!user.isAnonymous) return NextResponse.json({ ok: true, alreadySaved: true });

  const body = await readJson(request, 1024);
  const rawNext = body.ok && body.value && typeof (body.value as { next?: unknown }).next === "string"
    ? (body.value as { next: string }).next
    : null;
  const next = safeNextPath(rawNext, "/my");

  const token = newClaimToken();
  const { error } = await createAdminClient().rpc("create_owner_claim", {
    p_anon_owner: user.id,
    p_token_hash: hashClaimToken(token),
  });
  if (error) return dbErrorResponse("create_owner_claim", error);

  const response = NextResponse.json({ ok: true });
  const options = {
    path: CLAIM_COOKIE_PATH,
    maxAge: CLAIM_MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: request.nextUrl.protocol === "https:",
  };
  response.cookies.set(CLAIM_COOKIE, token, options);
  response.cookies.set(CLAIM_NEXT_COOKIE, next, options);
  return response;
}
