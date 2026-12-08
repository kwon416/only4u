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
    if (linking) response.cookies.delete({ name: "only4u-google-link", path: "/auth/callback" });
    return response;
  };

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return redirect(next);
    }
  }

  // 코드·오류 내용은 로그나 주소에 남기지 않는다.
  return redirect("/login-error");
}
