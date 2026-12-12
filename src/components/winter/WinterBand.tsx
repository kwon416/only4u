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
 * 시트 안 첫 줄 요소들은 차례로 떠오른다(동작 줄이기에서는 바로 보임).
 */
export function WinterPage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WinterBand />
      <div className={styles.sheet}>{children}</div>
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
