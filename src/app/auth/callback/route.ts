import { NextResponse, type NextRequest } from "next/server";
import { CLAIM_COOKIE, CLAIM_COOKIE_PATH, CLAIM_NEXT_COOKIE, hashClaimToken, isClaimToken } from "@/lib/auth/owner-claim";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";

// 구글 로그인(OAuth) 완료 후 Supabase가 돌려보내는 주소. 인증 코드를 세션으로 교환한다.
// "구글로 저장하기"로 왔다면(이전 토큰 쿠키) 로그인 직전 익명 세션의 선물을 이 계정으로 옮긴다.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const claimToken = request.cookies.get(CLAIM_COOKIE)?.value;
  const claiming = isClaimToken(claimToken);
  const next = claiming
    ? safeNextPath(request.cookies.get(CLAIM_NEXT_COOKIE)?.value, "/my")
    : safeNextPath(searchParams.get("next"), "/my");

  const redirect = (path: string) => {
    const response = NextResponse.redirect(new URL(path, origin));
    for (const name of [CLAIM_COOKIE, CLAIM_NEXT_COOKIE]) {
      if (request.cookies.has(name)) response.cookies.set(name, "", { path: CLAIM_COOKIE_PATH, maxAge: 0 });
    }
    // 예전 계정 연결 방식의 쿠키가 남아 있으면 지운다.
    if (request.cookies.has("only4u-google-link")) response.cookies.set("only4u-google-link", "", { path: CLAIM_COOKIE_PATH, maxAge: 0 });
    return response;
  };

  if (code && !searchParams.has("error")) {
    let userId: string | null = null;
    let isAnonymous = true;
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user) {
        userId = data.user.id;
        isAnonymous = data.user.is_anonymous === true;
      }
    } catch {
      // 세션 교환 중 예외도 같은 안내 화면으로 보낸다.
    }

    if (userId) {
      if (!claiming || isAnonymous) return redirect(next);
      return redirect((await claimGifts(claimToken, userId)) ? withParam(next, "saved", "1") : "/my?saved=failed");
    }
  }

  // 오류 안내 주소에 인증 응답을 전달하지 않는다.
  return redirect("/login-error");
}

async function claimGifts(token: string, newOwner: string): Promise<boolean> {
  const admin = createAdminClient();
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = await admin.rpc("claim_anonymous_gifts", { p_token_hash: hashClaimToken(token), p_new_owner: newOwner });
    if (!error) return true;
    // 토큰이 없거나 만료됐으면 다시 해도 같다.
    if (error.code === "O4404" || error.code === "O4422") {
      console.error(`[claim_anonymous_gifts] code=${error.code}`);
      return false;
    }
    console.error(`[claim_anonymous_gifts] db error code=${error.code ?? "unknown"}`);
  }
  return false;
}

function withParam(path: string, key: string, value: string): string {
  const [base, hash = ""] = path.split("#", 2);
  const joiner = base.includes("?") ? "&" : "?";
  return `${base}${joiner}${key}=${value}${hash ? `#${hash}` : ""}`;
}
