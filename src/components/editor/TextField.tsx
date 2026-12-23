"use client";

import { useId } from "react";
import { graphemeLength } from "@/lib/draft/text";
import styles from "./editor.module.css";

type Props = {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  required?: boolean;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  help?: string;
  /** 사진 줄처럼 좁은 곳: 라벨은 화면 읽기 프로그램에만, 글자 수는 입력했을 때만 보인다. */
  compact?: boolean;
  /** 이 칸 하나로 이루어진 구역: 라벨을 다른 구역 제목과 같은 모양(명조)으로 보인다. */
  sectionLabel?: boolean;
  /** 비어 있는 필수 칸 등: 테두리를 강조하고 아래에 안내를 보여 준다. */
  error?: string | null;
  /** 편지지 위의 칸. name: 손글씨 별명 한 줄, letter: 줄이 그어진 본문(라벨은 화면 읽기 프로그램에만). */
  variant?: "name" | "letter";
};

// 글자 수는 사용자 인지 문자 기준. 한글 조합 중 입력이 잘리지 않도록 maxLength로 자르지 않고,
// 넘으면 안내만 한다(발행 때 서버가 다시 검사한다).
export function TextField({ id: fieldId, label, value, onChange, max, required, multiline, rows = 4, placeholder, help, compact, sectionLabel, error, variant }: Props) {
  const generatedId = useId();
  const id = fieldId ?? generatedId;
  const count = graphemeLength(value);
  const over = count > max;
  const describedBy = [`${id}-count`, help ? `${id}-help` : null, over ? `${id}-over` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  const invalid = over || !!error || undefined;

  return (
    <div className={[compact ? styles.compactField : styles.field, variant === "name" && styles.nameField, variant === "letter" && styles.letterField].filter(Boolean).join(" ")}>
      <div className={compact ? styles.compactLabelRow : styles.labelRow}>
        <label htmlFor={id} className={compact || variant === "letter" ? styles.srOnly : sectionLabel ? styles.sectionTitle : styles.label}>
          {label}
          {required ? <span className={variant ? styles.srOnly : styles.required}> (필수)</span> : <span className={styles.optional}> (선택)</span>}
        </label>
        <span id={`${id}-count`} className={over ? styles.countOver : styles.count} hidden={compact && count === 0}>
          <span className={styles.srOnly}>글자 수 </span>
          {count}/{max}
        </span>
      </div>
      {help && (
        <p id={`${id}-help`} className={styles.help}>
          {help}
        </p>
      )}
      {multiline ? (
        <textarea
          id={id}
          className={styles.input}
          value={value}
          rows={rows}
          placeholder={placeholder}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          className={styles.input}
          value={value}
          placeholder={placeholder}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {error && !over && (
        <p id={`${id}-error`} className={styles.fieldError}>
          {error}
        </p>
      )}
      {over && (
        <p id={`${id}-over`} className={styles.fieldError}>
          {max}자까지 쓸 수 있어요. {count - max}자를 줄여 주세요.
        </p>
      )}
    </div>
  );
}
