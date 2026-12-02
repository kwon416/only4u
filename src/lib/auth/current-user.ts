import "server-only";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  /** 비로그인(익명 세션) 제작자 여부. 보관 기간 7일이 적용된다. */
  isAnonymous: boolean;
  /** 구글 로그인 사용자의 이메일(화면에 본인 계정 표시용). 익명이면 null */
  email: string | null;
};

// 쿠키의 토큰을 Supabase로 검증해 현재 사용자를 돌려준다. 확인되지 않으면 null.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims || typeof claims.sub !== "string") return null;
  const isAnonymous = claims.is_anonymous === true;
  return {
    id: claims.sub,
    isAnonymous,
    email: !isAnonymous && typeof claims.email === "string" ? claims.email : null,
  };
}
