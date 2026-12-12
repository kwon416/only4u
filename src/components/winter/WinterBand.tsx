import styles from "./winter.module.css";

/** 제작·내 선물 화면 맨 위의 얇은 밤하늘 띠. 입력 영역을 가리지 않게 흐름 안에 둔다. */
export function WinterBand() {
  return (
    <div className={styles.band} aria-hidden="true">
      <svg viewBox="0 0 400 48" preserveAspectRatio="none" focusable="false">
        <path className={styles.bandHill} d="M0 40 C60 30 120 44 200 36 S330 28 400 38 L400 48 L0 48 Z" />
      </svg>
    </div>
  );
}
