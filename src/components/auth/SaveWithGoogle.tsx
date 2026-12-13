"use client";

import { useState } from "react";
import { loadSupabase, useWarmSupabase } from "@/lib/supabase/lazy-client";

type Props = {
  /** 저장(구글 로그인)이 끝난 뒤 돌아올 같은 사이트 경로 */
  next: string;
  buttonClassName: string;
  errorClassName: string;
  label?: string;
};

// 로그인 없이 만든 선물을 구글 계정으로 옮긴다.
// 1) 서버가 1회용 이전 토큰을 httpOnly 쿠키로 심고 2) 구글 로그인으로 이동한다. 3) 콜백이 선물을 옮긴다.
export function SaveWithGoogle({ next, buttonClassName, errorClassName, label = "구글로 저장하기" }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useWarmSupabase();

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ next }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(typeof body.message === "string" ? body.message : "저장을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.");
        setBusy(false);
        return;
      }
      if (body.alreadySaved) {
        window.location.reload();
        return;
      }
      const { error } = await (await loadSupabase()).auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) {
        setMessage("구글 로그인 화면을 열지 못했어요. 잠시 후 다시 시도해 주세요.");
        setBusy(false);
      }
    } catch {
      setMessage("인터넷 연결을 확인하고 다시 시도해 주세요.");
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={buttonClassName} disabled={busy} onClick={save}>
        {busy ? "구글로 이동하는 중…" : label}
      </button>
      {message && (
        <p className={errorClassName} role="alert">
          {message}
        </p>
      )}
    </>
  );
}
