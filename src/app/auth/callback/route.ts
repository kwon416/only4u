import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";

// 구글 로그인(OAuth) 완료 후 Supabase가 돌려보내는 주소. 인증 코드를 세션으로 교환한다.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const linking = request.cookies.get("only4u-google-link")?.value === "1";
  const next = safeNextPath(searchParams.get("next"), linking ? "/start" : "/my");
  const redirect = (path: string) => {
    const response = NextResponse.redirect(new URL(path, origin));
    if (linking) response.cookies.set("only4u-google-link", "", { path: "/auth/callback", maxAge: 0 });
    return response;
  };

  if (code && !searchParams.has("error")) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return redirect(next);
    } catch {
      // 세션 교환 중 예외도 같은 안내 화면으로 보낸다.
    }
  }

  // 오류 안내 주소에 인증 응답을 전달하지 않는다.
  return redirect("/login-error");
}
