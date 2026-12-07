"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./create.module.css";

export function NewGiftButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const create = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/gifts", { method: "POST" });
      const body = await response.json().catch(() => ({}));
      if (response.ok && typeof body.giftId === "string") {
        router.push(`/create/${body.giftId}`);
        return;
      }
      setMessage(typeof body.message === "string" ? body.message : "선물을 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    } catch {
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
