"use client";

import { useEffect, useId, useRef } from "react";
import confetti from "canvas-confetti";
import { motion } from "motion/react";
import type { WrapId } from "../../../lib/draft/wrap";
import { FoilHeartArt } from "./FoilHeartArt";
import styles from "./endings.module.css";

// 마무리 장면: 포장별 연출(3~4초) 뒤에 서명과 "하나 더 전하는 말"이 정지 화면으로 남는다.
// 글은 처음부터 DOM에 있어 스크린리더는 바로 읽고, 화면에서만 연출 뒤에 나타난다.

const TEXT_DELAY_S = 2.4;

type Props = {
  wrap: WrapId;
  /** 서명 줄("○○의 크리스마스 카드")에 쓸 보내는 사람 표시. 받침에 따라 바뀌는 조사를 피했다 */
  sender: React.ReactNode;
  /** 하나 더 전하는 말(빈 문자열이면 표시 없음). 일반 텍스트, 줄바꿈 유지 */
  message: string;
  reducedMotion: boolean;
};

type Burst = (fire: confetti.CreateTypes) => number | undefined;

const BURSTS: Record<WrapId, Burst> = {
  // 위에서 별빛이 쏟아진다
  "snow-night": (fire) => {
    fire({ particleCount: 70, spread: 160, startVelocity: 18, gravity: 0.55, ticks: 260, origin: { x: 0.5, y: -0.05 },
      shapes: ["star"], colors: ["#e3be70", "#fffdf7", "#d8af57"], scalar: 1.1 });
    return undefined;
  },
  // 봉투에서 꽃잎이 터져 오른다
  "red-ribbon": (fire) => {
    return window.setTimeout(() => fire({ particleCount: 60, spread: 80, startVelocity: 32, gravity: 0.8, ticks: 220, origin: { x: 0.5, y: 0.62 },
      shapes: ["circle"], colors: ["#b3283a", "#f2a7b3", "#fffdf7", "#e3be70"], scalar: 0.9 }), 900);
  },
  // 불꽃이 켜지면 따뜻한 불티가 흩어진다
  fireplace: (fire) => {
    return window.setTimeout(() => fire({ particleCount: 50, spread: 360, startVelocity: 14, gravity: 0.4, ticks: 220, origin: { x: 0.5, y: 0.42 },
      shapes: ["circle"], colors: ["#ffd9a8", "#e0793a", "#e3be70"], scalar: 0.8 }), 1500);
  },
};

export function Ending({ wrap, sender, message, reducedMotion }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (reducedMotion || !canvas) return;
    const fire = confetti.create(canvas, { resize: true, disableForReducedMotion: true });
    const timer = BURSTS[wrap](fire);
    return () => {
      window.clearTimeout(timer);
      fire.reset();
    };
  }, [wrap, reducedMotion]);

  const reveal = reducedMotion ? {} : {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: TEXT_DELAY_S, duration: 0.6, ease: "easeOut" as const },
  };

  return (
    <div className={styles.ending}>
      <div className={styles.stage} aria-hidden="true">
        {wrap === "snow-night" && <StarArt still={reducedMotion} />}
        {wrap === "red-ribbon" && <BloomArt still={reducedMotion} />}
        {wrap === "fireplace" && <FoilHeartArt still={reducedMotion} />}
        <canvas ref={canvasRef} className={styles.canvas} />
      </div>
      <motion.div className={styles.words} {...reveal}>
        <p className={styles.signature}>{sender}의 크리스마스 카드</p>
        {message && <p className={styles.message}>{message}</p>}
      </motion.div>
    </div>
  );
}

const spring = { type: "spring" as const, stiffness: 120, damping: 14 };

/** 눈 내리는 밤: 큰 별이 켜진다 */
function StarArt({ still }: { still: boolean }) {
  const glow = useId();
  return (
    <svg className={styles.art} viewBox="0 0 200 160" focusable="false">
      <defs>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="var(--color-gold-2)" stopOpacity=".55" />
          <stop offset="1" stopColor="var(--color-gold-2)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <motion.circle cx="100" cy="80" r="70" fill={`url(#${glow})`}
        initial={still ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.8, duration: 1.2 }} style={{ transformOrigin: "100px 80px" }} />
      <motion.path className={styles.star}
        d="M100 30 L112 66 L150 66 L119 88 L131 124 L100 102 L69 124 L81 88 L50 66 L88 66 Z"
        initial={still ? false : { opacity: 0, scale: 0.2, rotate: -40 }} animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ ...spring, delay: 0.6 }} style={{ transformOrigin: "100px 80px" }} />
    </svg>
  );
}

/** 빨간 리본: 봉투가 열리고 꽃이 피어난다 */
function BloomArt({ still }: { still: boolean }) {
  const petals = [0, 60, 120, 180, 240, 300];
  return (
    <svg className={styles.art} viewBox="0 0 200 160" focusable="false">
      <motion.path className={styles.envelopeBack} d="M58 98 L96 70 Q100 67 104 70 L142 98 Z"
        initial={still ? false : { scaleY: 0 }} animate={{ scaleY: 1 }}
        transition={{ delay: 0.6, duration: 0.35, ease: "easeOut" }} style={{ transformOrigin: "50% 100%" }} />
      <rect className={styles.envelopeBack} x="58" y="97" width="84" height="50" />
      <motion.g initial={still ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.9 }}
        style={{ transformOrigin: "100px 96px" }}>
        <path className={styles.stem} d="M100 112 C98 92 102 78 100 62" />
        <path className={styles.leaf} d="M100 92 C88 88 82 80 80 72 C92 74 98 82 100 92 Z" />
        {petals.map((deg) => (
          <ellipse key={deg} className={styles.petal} cx="100" cy="40" rx="11" ry="20" transform={`rotate(${deg} 100 58)`} />
        ))}
        <circle className={styles.flowerHeart} cx="100" cy="58" r="9" />
      </motion.g>
      <path className={styles.envelopeFront} d="M58 97 L100 124 L142 97 V146 a4 4 0 0 1 -4 4 H62 a4 4 0 0 1 -4 -4 Z" />
      <path className={styles.envelopeFold} d="M60 149 L91 119 M140 149 L109 119" />
      {!still && (
        <motion.path className={styles.envelopeFlap} d="M58 97 H142 L104 127 Q100 130 96 127 Z"
          initial={{ scaleY: 1 }} animate={{ scaleY: 0 }}
          transition={{ delay: 0.3, duration: 0.3, ease: "easeIn" }} style={{ transformOrigin: "50% 0%" }} />
      )}
    </svg>
  );
}
