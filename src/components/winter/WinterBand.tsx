import Link from "next/link";
import { Snowfall } from "./Snowfall";
import { WinterLand, WinterSky } from "./WinterScene";
import styles from "./winter.module.css";

/** 앱 화면 맨 위의 겨울 밤 머리띠. 눈이 내리고, 아래 종이 시트가 살짝 덮는다. 장식이므로 숨긴다. */
export function WinterBand() {
  return (
    <div className={styles.band} aria-hidden="true">
      <WinterSky />
      <Snowfall density={0.5} />
      <WinterLand className={styles.bandLand} />
    </div>
  );
}

/**
 * 소개 화면을 뺀 앱 화면 공통 틀: 겨울 밤 머리띠 + 그 위로 올라오는 종이 시트.
 * 머리띠 왼쪽 위의 only4u 로고가 모든 앱 화면에서 같은 자리의 소개 화면 링크다.
 */
export function WinterPage({ children, editing = false }: { children: React.ReactNode; editing?: boolean }) {
  return (
    <>
      <header className={styles.bandHeader}>
        <WinterBand />
        {/* 작성 중에는 문서 이동으로 beforeunload의 미저장 확인을 거친다. */}
        {editing ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a className={styles.bandLogo} href="/">only4u</a>
        ) : (
          <Link className={styles.bandLogo} href="/" prefetch={false}>only4u</Link>
        )}
      </header>
      <div className={styles.sheet} data-app-sheet="">{children}</div>
    </>
  );
}

/** 발행 직후 같은 축하 순간에 금색 별과 눈송이가 한 번 퍼진다. */
export function Celebrate() {
  return (
    <span className={styles.burst} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
    </span>
  );
}
