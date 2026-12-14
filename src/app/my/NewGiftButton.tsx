"use client";

import { useState } from "react";
import styles from "./my.module.css";
import { createGiftAndOpen } from "../actions/create-gift";
import { isRedirectError } from "next/dist/client/components/redirect-error";

export function NewGiftButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const create = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      // 만들기와 작성 화면 열기를 한 번의 요청으로 한다(성공하면 화면이 바뀐다).
      const result = await createGiftAndOpen();
      setMessage(result.message);
    } catch (error) {
      if (isRedirectError(error)) throw error;
      setMessage("인터넷 연결을 확인하고 다시 시도해 주세요.");
    }
    setBusy(false);
  };

  return (
    <>
      <button type="button" className={styles.primaryButton} disabled={busy} onClick={create}>
        {busy ? "준비하는 중…" : "새 선물 만들기"}
      </button>
      {message && (
        <p className={styles.error} role="alert">
          {message}
        </p>
      )}
    </>
  );
}
