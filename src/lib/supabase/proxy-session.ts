import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

// 요청마다 만료된 인증 토큰을 갱신하고 갱신된 쿠키를 응답에 싣는다.
// 접근 제어는 여기서 하지 않는다. 소유권 확인은 각 서버 요청에서 한다.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims()가 토큰을 검증하고 필요하면 갱신한다. 이 호출과 위 클라이언트 생성 사이에 다른 코드를 두지 않는다.
  await supabase.auth.getClaims();

  return response;
}
