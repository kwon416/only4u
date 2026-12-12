"use client";

import { setSnowEnabled, useSnowEnabled } from "./snow-preference";
import styles from "./winter.module.css";

/** 눈 내리기를 끄고 켜는 원형 버튼. 상태는 aria-pressed로 알린다. */
export function SnowToggle({ className }: { className?: string }) {
  const enabled = useSnowEnabled();
  return (
    <button
      type="button"
      className={className ? `${styles.toggle} ${className}` : styles.toggle}
      aria-pressed={enabled}
      aria-label="눈 내리는 효과"
      title={enabled ? "눈 내리는 효과 끄기" : "눈 내리는 효과 켜기"}
      onClick={() => setSnowEnabled(!enabled)}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
          <path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
          {!enabled && <path d="M4 4l16 16" strokeWidth="2" />}
        </g>
      </svg>
    </button>
  );
}
