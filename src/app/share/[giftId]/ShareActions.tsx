"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import styles from "@/app/my/my.module.css";

const noopSubscribe = () => () => {};

// 링크는 서버 로그·Referer에 남지 않도록 비밀값을 주소의 # 뒤에 둔다(수신 페이지 W6과 같은 형식).
function useShareUrl(token: string): string | null {
  return useSyncExternalStore(
    noopSubscribe,
    () => `${window.location.origin}/g#${token}`,
    () => null,
  );
}

function useCanShare(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
}

// 메신저에 붙는 문구에는 별명·사진·편지를 넣지 않는다.
const SHARE_TEXT = "only4u 크리스마스 선물이 도착했어요.";

export function ShareActions({ token }: { token: string }) {
  const url = useShareUrl(token);
  const canShare = useCanShare();
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; tone: "ok" | "bad" } | null>(null);

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setMessage({ text: "링크를 복사했어요. 메신저에 붙여 넣어 보내 주세요.", tone: "ok" });
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      setMessage({ text: "자동 복사가 되지 않았어요. 위 링크를 길게 눌러 직접 복사해 주세요.", tone: "bad" });
    }
  };

  const share = async () => {
    if (!url) return;
    try {
      await navigator.share({ title: "only4u", text: SHARE_TEXT, url });
      // 공유 창에서 실제로 보냈는지는 알 수 없으므로 "보냈어요"라고 하지 않는다.
      setMessage(null);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setMessage({ text: "공유 창을 열지 못했어요. 링크 복사로 보내 주세요.", tone: "bad" });
    }
  };

  return (
    <div>
      <label htmlFor="share-url" className={styles.subtitle}>
        선물 링크
      </label>
      <input
        id="share-url"
        ref={inputRef}
        className={styles.linkBox}
        readOnly
        value={url ?? "링크를 준비하는 중…"}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button type="button" className={styles.primaryButton} disabled={!url} onClick={copy}>
        링크 복사
      </button>
      {canShare && (
        <button type="button" className={styles.secondaryButton} disabled={!url} onClick={share}>
          다른 앱으로 공유
        </button>
      )}
      <p className={message?.tone === "bad" ? styles.error : styles.help} role="status" aria-live="polite">
        {message?.text ?? ""}
      </p>
    </div>
  );
}
