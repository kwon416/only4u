import type { WrapId } from "../../../lib/draft/wrap";
import { Snowfall } from "@/components/winter/Snowfall";
import { WinterLand, WinterSky } from "@/components/winter/WinterScene";
import styles from "./wraps.module.css";

// 카드 디자인별 배경 그림. 색은 렌더러 루트의 data-wrap이 바꾸는 토큰을 쓴다(wraps.module.css).
// 장식이므로 모두 aria-hidden이다.

/** 종이 전체(표지) 또는 위쪽 띠(연 뒤 장면) 뒤를 채우는 바탕. 부모는 position: relative, isolation: isolate. */
export function WrapBackdrop({ wrap, variant }: { wrap: WrapId; variant: "cover" | "band" }) {
  if (wrap === "snow-night") return <><WinterSky />{variant === "cover" && <Snowfall density={0.7} />}</>;
  return (
    <>
      <div className={`${styles.backdrop} ${styles[wrap === "red-ribbon" ? "ribbonPaper" : "hearthWall"]}`} aria-hidden="true">
        {wrap === "red-ribbon" && variant === "cover" && <RibbonCorner />}
        {wrap === "fireplace" && <Garland compact={variant === "band"} />}
      </div>
      {variant === "cover" && <Snowfall density={wrap === "red-ribbon" ? 0.35 : 0.5} />}
    </>
  );
}

/** 표지 아래쪽 그림. 버튼 자리(coverActions)와 이어진다. */
export function WrapGround({ wrap, className }: { wrap: WrapId; className?: string }) {
  if (wrap === "snow-night") return <WinterLand className={className} />;
  return (
    <div className={className ? `${styles.ground} ${className}` : styles.ground} aria-hidden="true">
      {wrap === "red-ribbon" ? <CardRow /> : <Hearth />}
    </div>
  );
}

/** 오른쪽 위에서 내려오는 리본과 큰 나비매듭 */
function RibbonCorner() {
  return (
    <>
      <span className={styles.ribbonBand} />
      <svg className={styles.ribbonCorner} viewBox="0 0 240 150" focusable="false">
        <g transform="translate(178 70) scale(.92)">
          <path className={styles.bowLoop} d="M0 0 C-30 -46 -78 -36 -64 -6 C-56 10 -24 8 0 0 Z" />
          <path className={styles.bowLoop} d="M0 0 C30 -46 78 -36 64 -6 C56 10 24 8 0 0 Z" />
          <path className={styles.bowTail} d="M-4 4 L-30 66 L-18 60 L-12 74 L4 8 Z" />
          <path className={styles.bowTail} d="M4 4 L30 66 L18 60 L12 74 L-4 8 Z" />
          <circle className={styles.bowKnot} r="10" />
        </g>
      </svg>
    </>
  );
}

/** 바닥에 세워 둔 카드와 봉투들 */
function CardRow() {
  const items: [kind: "card" | "envelope", x: number, w: number, h: number, tone: string, tilt: number][] = [
    ["envelope", -150, 82, 54, "toneRed", -4], ["card", -50, 50, 66, "toneGreen", 3], ["envelope", 20, 88, 58, "toneGold", -3],
    ["card", 126, 48, 64, "toneRed", 4], ["envelope", 186, 82, 54, "toneGreen", 2], ["card", 286, 52, 70, "toneGold", -4],
    ["envelope", 350, 84, 56, "toneRed", 3], ["card", 450, 50, 66, "toneGreen", -3], ["envelope", 520, 86, 56, "toneGold", 3],
  ];
  return (
    <svg viewBox="-400 0 1200 240" preserveAspectRatio="xMidYMax slice" focusable="false">
      <path className={styles.floor} d="M-400 206 C-200 196 0 212 200 204 S600 196 800 206 L800 240 L-400 240 Z" />
      {items.map(([kind, x, w, h, tone, tilt]) => (
        <g key={x} transform={`translate(${x} ${212 - h}) rotate(${tilt} ${w / 2} ${h})`}>
          <rect className={styles[tone]} width={w} height={h} rx="3" />
          {kind === "envelope" ? (
            <>
              <path className={styles.paperLine} d={`M3 3 L${w / 2} ${h * 0.56} L${w - 3} 3`} />
              <circle className={styles.paperMark} cx={w / 2} cy={h * 0.54} r="6" />
            </>
          ) : (
            <>
              <rect className={styles.paperLine} x="5" y="5" width={w - 10} height={h - 10} rx="2" />
              <path className={styles.paperMark} d={`M${w / 2} ${h * 0.24} l${w * 0.2} ${h * 0.24} h-${w * 0.08} l${w * 0.12} ${h * 0.2} h-${w * 0.48} l${w * 0.12} -${h * 0.2} h-${w * 0.08} Z`} />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

/** 벽난로와 불, 양말 두 짝 */
function Hearth() {
  return (
    <svg viewBox="-400 0 1200 240" preserveAspectRatio="xMidYMax slice" focusable="false">
      <path className={styles.hearthFloor} d="M-400 214 H800 V240 H-400 Z" />
      <rect className={styles.brick} x="70" y="96" width="260" height="122" rx="6" />
      <rect className={styles.mantel} x="54" y="86" width="292" height="16" rx="4" />
      <path className={styles.firebox} d="M120 218 V156 C120 126 160 114 200 114 C240 114 280 126 280 156 V218 Z" />
      <g className={styles.flames}>
        <path className={styles.flameOuter} d="M200 214 C160 214 150 186 168 166 C170 182 180 184 182 176 C184 160 194 150 200 136 C206 152 222 160 220 180 C226 174 230 168 232 162 C248 184 240 214 200 214 Z" />
        <path className={styles.flameInner} d="M200 214 C180 214 176 198 186 186 C190 196 196 194 196 186 C198 178 202 172 204 164 C210 178 220 188 214 204 C212 210 206 214 200 214 Z" />
      </g>
      <rect className={styles.log} x="164" y="206" width="72" height="10" rx="5" />
      {[100, 286].map((x) => (
        <g key={x} transform={`translate(${x} 102)`}>
          <path className={styles.stocking} d="M0 0 h20 v30 c0 10 4 14 14 16 c8 2 8 14 -2 14 h-18 c-10 0 -14 -6 -14 -16 Z" />
          <rect className={styles.stockingCuff} x="-2" y="-2" width="24" height="9" rx="3" />
        </g>
      ))}
    </svg>
  );
}

/** 위쪽에 걸린 가랜드(전구 줄) */
function Garland({ compact }: { compact: boolean }) {
  const bulbs = Array.from({ length: 11 }, (_, i) => i);
  return (
    <svg className={compact ? `${styles.garland} ${styles.garlandBand}` : styles.garland} viewBox="0 0 400 60" preserveAspectRatio="none" focusable="false">
      <path className={styles.garlandWire} d="M0 8 Q100 40 200 14 T400 10" />
      {bulbs.map((i) => {
        const x = 18 + i * 36;
        const y = 8 + Math.sin((x / 400) * Math.PI * 2) * 10 + 14 * Math.sin((x / 400) * Math.PI);
        return <circle key={i} className={i % 2 ? styles.bulbWarm : styles.bulbGold} cx={x} cy={y + 6} r="4" style={{ animationDelay: `${i * 0.35}s` }} />;
      })}
    </svg>
  );
}
