import Link from "next/link";
import { ArrowLeft } from "./icons";
import { PostHeader } from "./PostHeader";
import styles from "./post.module.css";

/**
 * 소개 화면을 뺀 앱 화면 공통 틀: 종이 바탕과 인쇄 테두리, 우체국 머리말.
 * 머리말 왼쪽의 `홈`이 모든 앱 화면에서 같은 자리의 소개 화면 링크다.
 */
export function PostPage({ children, label = "겨울 특별 우편", editing = false, wide = false }: {
  children: React.ReactNode;
  /** 머리말 오른쪽의 우편 분류 */
  label?: string;
  /** 작성 중에는 문서 이동으로 beforeunload의 미저장 확인을 거친다. */
  editing?: boolean;
  /** PC에서 작성과 미리보기를 나란히 놓는 넓은 틀 */
  wide?: boolean;
}) {
  const home = <><ArrowLeft />홈</>;
  return (
    <div className={wide ? `${styles.page} ${styles.pageWide}` : styles.page}>
      <PostHeader
        left={editing ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a className={styles.homeLink} href="/">{home}</a>
        ) : (
          <Link className={styles.homeLink} href="/" prefetch={false}>{home}</Link>
        )}
        right={label}
      />
      {children}
    </div>
  );
}

/** 발행 직후 같은 축하 순간에 금색 별이 한 번 퍼진다. */
export function Celebrate() {
  return (
    <span className={styles.burst} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
    </span>
  );
}
