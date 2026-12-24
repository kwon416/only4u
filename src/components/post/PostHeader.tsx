import styles from "./post.module.css";
import { StarMark } from "./icons";

/** 우체국 머리말: 왼쪽 칸 · only4u · 오른쪽 우편 분류. 색은 부모의 글자색과 --post-* 변수를 따른다. */
export function PostHeader({ left, logo, right, rule }: {
  left?: React.ReactNode;
  logo?: React.ReactNode;
  right: React.ReactNode;
  /** 아래 구분선 자리에 대신 놓을 것(사진 스토리의 진행 막대) */
  rule?: React.ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.headerRow}>
        <span className={styles.headerLeft}>{left ?? <PostDate />}</span>
        {logo ?? <span className={styles.logo}>only4u</span>}
        <span className={styles.headerRight}>{right}</span>
      </div>
      {rule ?? <span className={styles.headerRule} aria-hidden="true" />}
    </header>
  );
}

/** 머리말 왼쪽의 날짜 도장 */
export function PostDate() {
  return <span className={styles.date} aria-hidden="true"><StarMark />12.24</span>;
}

/** 양옆에 짧은 선이 있는 작은 분류 문구 */
export function PostLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={className ? `${styles.label} ${className}` : styles.label}>{children}</p>;
}
