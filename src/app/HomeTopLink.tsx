"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

// 소개 화면을 정적으로 두기 위해, 로그인(구글·익명) 여부는 브라우저에서 Supabase 세션 쿠키가 있는지로만 본다.
// 실제 확인은 /my가 서버에서 한다(쿠키가 만료됐으면 /my가 /start로 보낸다).
const hasSessionCookie = () => /(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie);
const subscribe = () => () => {};

export function HomeTopLink({ className }: { className?: string }) {
  const signedIn = useSyncExternalStore(subscribe, hasSessionCookie, () => false);
  return (
    <Link className={className} href={signedIn ? "/my" : "/start"} prefetch={false}>
      {signedIn ? "내 선물" : "로그인"}
    </Link>
  );
}
