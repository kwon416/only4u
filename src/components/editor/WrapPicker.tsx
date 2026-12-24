"use client";

import { WRAP_IDS, type WrapId } from "@/lib/draft/wrap";
import { Envelope } from "@/components/post/Envelope";
import styles from "./editor.module.css";

// 미리보기 위의 카드 디자인 고르기. 고르면 바로 미리보기가 바뀌고 자동 저장된다.
const WRAP_LABELS: Record<WrapId, string> = {
  "snow-night": "눈 내리는 밤",
  "red-ribbon": "빨간 리본",
  fireplace: "따뜻한 벽난로",
};

export function WrapPicker({ value, onChange }: { value: WrapId; onChange: (wrap: WrapId) => void }) {
  return (
    <fieldset className={styles.wrapPicker}>
      <legend className={styles.wrapLegend}>카드 디자인</legend>
      <div className={styles.wrapOptions}>
        {WRAP_IDS.map((id) => (
          <label key={id} className={styles.wrapOption} data-wrap={id}>
            <input type="radio" name="gift-wrap" value={id} checked={value === id} onChange={() => onChange(id)} />
            <span className={styles.wrapSwatch} aria-hidden="true">
              <Envelope open={false} ribbon={id === "red-ribbon"} className={styles.wrapEnvelope} />
            </span>
            <span>{WRAP_LABELS[id]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
