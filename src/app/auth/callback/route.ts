import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";

// 구글 로그인(OAuth) 완료 후 Supabase가 돌려보내는 주소. 인증 코드를 세션으로 교환한다.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), "/start");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  // 코드·오류 내용은 로그나 주소에 남기지 않는다.
  return NextResponse.redirect(new URL("/login-error", origin));
}
