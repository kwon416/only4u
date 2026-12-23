"use client";

import { useEffect, useSyncExternalStore } from "react";
import { toast, toastStore, type Toast } from "./store";
import styles from "./toast.module.css";

const empty: Toast[] = [];

/** 화면 아래 가운데에 알림을 쌓아 보여 준다. 화면 읽기 프로그램에는 status로 읽힌다. 루트 레이아웃에 한 번만 둔다. */
export function Toaster() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, () => empty);
  return (
    <div className={styles.region} role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <p key={t.id} className={t.tone === "bad" ? `${styles.toast} ${styles.bad}` : styles.toast}>
          {t.message}
          {t.action && (
            <button type="button" className={styles.action} onClick={() => { toastStore.dismiss(t.id); t.action?.onClick(); }}>
              {t.action.label}
            </button>
          )}
        </p>
      ))}
    </div>
  );
}

/** 서버에서 그린 화면이 처음 열릴 때 한 번 알림을 띄운다(예: ?saved=1). */
export function ToastOnMount({ message, tone = "ok" }: { message: string; tone?: Toast["tone"] }) {
  useEffect(() => { toast(message, tone); }, [message, tone]);
  return null;
}
