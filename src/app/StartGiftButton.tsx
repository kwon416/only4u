"use client";

import { useState } from "react";
import { loadSupabase, useWarmSupabase } from "@/lib/supabase/lazy-client";
import { createGiftAndOpen, openFromIntro } from "./actions/create-gift";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { MailIcon } from "@/components/post/icons";
import styles from "./(info)/info.module.css";

// 로그인 선택 없이 바로 작성 화면으로 간다. 세션이 없으면 이 순간 익명 세션을 만든다.
// 이미 세션(구글·익명)이 있으면 유효한 선물이 없을 때만 새로 만들고, 있으면 내 카드로 간다.
// 로그인 확인을 브라우저에서 해서 소개 화면은 정적으로 둔다.
export function StartGiftButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useWarmSupabase();

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const supabase = await loadSupabase();
      const { data } = await supabase.auth.getSession();
      // 세션 확인과 '없으면 만들기'는 서버 액션이 다시 한다(성공하면 화면이 바뀐다).
      if (data.session) {
        const result = await openFromIntro();
        setMessage(result.message);
        setBusy(false);
        return;
      }
      const { error } = await supabase.auth.signInAnonymously();
      if (error) {
        setMessage(error.status === 429 ? "지금 시작하는 사람이 많아요. 잠시 후 다시 시도해 주세요." : "시작하지 못했어요. 잠시 후 다시 시도해 주세요.");
        setBusy(false);
        return;
      }
      // 만들기와 작성 화면 열기를 한 번의 요청으로 한다(성공하면 이 함수는 돌아오지 않고 화면이 바뀐다).
      const result = await createGiftAndOpen();
      setMessage(result.message);
    } catch (error) {
      // redirect는 내부적으로 예외로 전달된다. 화면 이동이면 그대로 둔다.
      if (isRedirectError(error)) throw error;
      setMessage("인터넷 연결을 확인하고 다시 시도해 주세요.");
    }
    setBusy(false);
  };

  return (
    <div className={styles.ctaWrap}>
      <button type="button" className={styles.cta} disabled={busy} onClick={start}>
        <MailIcon />
        {busy ? "준비하는 중…" : "카드 만들기"}
      </button>
      {message && (
        <p className={styles.ctaError} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
