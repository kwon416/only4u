import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy-session";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // 정적 파일과 수신 페이지(/g)·수신 API(/api/view)·상태 점검(/api/health)은 제외한다. 수신자는 로그인하지 않으므로 인증 쿠키를 다루지 않는다.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|g$|g/|api/view/|api/cron/|api/health|robots.txt|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
