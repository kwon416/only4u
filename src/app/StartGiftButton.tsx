"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loadSupabase, useWarmSupabase } from "@/lib/supabase/lazy-client";
import styles from "./(info)/info.module.css";

// 로그인 선택 없이 바로 작성 화면으로 간다. 세션이 없으면 이 순간 익명 세션을 만든다.
// 이미 세션(구글·익명)이 있으면 내 선물로 간다. 로그인 확인을 브라우저에서 해서 소개 화면은 정적으로 둔다.
export function StartGiftButton() {
  const router = useRouter();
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
      // 세션 확인은 /my가 서버에서 다시 한다.
      // 선물이 하나도 없는 구글 사용자는 /my가 바로 새 선물을 만들어 작성 화면으로 보낸다(new=1).
      if (data.session) {
        router.push("/my?new=1");
        return;
      }
      const { error } = await supabase.auth.signInAnonymously();
      if (error) {
        setMessage(error.status === 429 ? "지금 시작하는 사람이 많아요. 잠시 후 다시 시도해 주세요." : "시작하지 못했어요. 잠시 후 다시 시도해 주세요.");
        setBusy(false);
        return;
      }
      const response = await fetch("/api/gifts", { method: "POST" });
      const body = await response.json().catch(() => ({}));
      if (response.ok && typeof body.giftId === "string") {
        router.push(`/create/${body.giftId}`);
        return;
      }
      // 이미 만든 선물이 있으면(비로그인 1개 제한) 내 선물에서 이어 쓴다.
      if (body.code === "anonymous_gift_limit") {
        router.push("/my");
        return;
      }
      setMessage(typeof body.message === "string" ? body.message : "선물을 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    } catch {
      setMessage("인터넷 연결을 확인하고 다시 시도해 주세요.");
    }
    setBusy(false);
  };

  return (
    <div className={styles.ctaWrap}>
      <button type="button" className={styles.cta} disabled={busy} onClick={start}>
        {busy ? "준비하는 중…" : "선물 만들기"}
      </button>
      {message && (
        <p className={styles.ctaError} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
