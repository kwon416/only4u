import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/env";

// 서버 전용 Supabase 클라이언트(service_role). 브라우저 코드에서 import하면 빌드가 실패한다.
// 데이터베이스는 이 클라이언트로만 접근한다. 호출 전에 반드시 사용자를 확인하고 p_owner로 넘긴다.
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("환경변수 SUPABASE_SECRET_KEY가 설정되지 않았습니다.");
  }
  return createClient(supabaseUrl(), secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
