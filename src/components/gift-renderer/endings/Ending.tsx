"use client";

import { useEffect, useId, useRef } from "react";
import confetti from "canvas-confetti";
import { motion } from "motion/react";
import type { WrapId } from "../../../lib/draft/wrap";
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

const BURSTS: Record<Exclude<WrapId, "fireplace">, Burst> = {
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
};

export function Ending({ wrap, sender, message, reducedMotion }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (reducedMotion || wrap === "fireplace" || !canvas) return;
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
        {wrap === "fireplace" && <HearthArt still={reducedMotion} />}
        {wrap !== "fireplace" && <canvas ref={canvasRef} className={styles.canvas} />}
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

/** 따뜻한 벽난로: 금박 하트 안에 불이 켜지고 양옆에 겨울 잎이 드러난다. */
function HearthArt({ still }: { still: boolean }) {
  const glow = useId();
  const foil = useId();
  return (
    <svg className={styles.art} viewBox="0 0 200 160" focusable="false">
      <defs>
        <radialGradient id={glow}>
          <stop stopColor="var(--wrap-fire)" stopOpacity=".58" />
          <stop offset="1" stopColor="var(--wrap-fire)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={foil} x2="0" y2="1">
          <stop stopColor="var(--color-gold-2)" />
          <stop offset=".55" stopColor="var(--color-gold)" />
          <stop offset="1" stopColor="var(--wrap-fire)" />
        </linearGradient>
      </defs>
      <motion.circle cx="100" cy="82" r="76" fill={`url(#${glow})`}
        initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.8 }} />
      <motion.path fill="none" stroke={`url(#${foil})`} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"
        d="M100 122 C88 111 50 87 50 60 C50 33 83 26 100 49 C117 26 150 33 150 60 C150 87 112 111 100 122 Z"
        initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ duration: 1.45, ease: "easeInOut" }} />
      <motion.g initial={still ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.85, duration: 0.85, ease: "easeOut" }}>
        <path fill={`url(#${foil})`} d="M100 100 C84 100 80 85 90 73 Q89 81 94 82 C91 71 104 66 100 55 Q113 65 108 79 Q113 77 113 71 C125 90 111 100 100 100Z" />
        <path fill="var(--color-gold-2)" d="M100 100 Q89 95 100 80 Q100 86 105 89 Q109 96 100 100Z" />
      </motion.g>
      <motion.g fill="var(--color-gold)" initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }}
        transition={{ delay: 1.35, duration: 0.8 }}>
        {[1, -1].map((side) => (
          <g key={side} transform={side === 1 ? undefined : "translate(200 0) scale(-1 1)"}>
            <path d="M87 125 Q56 118 39 88" fill="none" stroke="var(--color-gold)" strokeWidth=".65" />
            <path d="M45 97 Q34 94 33 81 Q43 85 45 97 M55 109 Q43 108 37 99 Q48 100 55 109 M68 118 Q56 121 49 113 Q59 112 68 118 M66 117 Q56 110 58 99 Q66 106 66 117 M79 123 Q69 119 70 111 Q77 115 79 123" />
            <circle cx="44" cy="118" r="1.6" /><circle cx="50" cy="123" r="1" />
            <path d="M33 48 Q34 56 39 57 Q34 58 33 66 Q32 58 27 57 Q32 56 33 48" />
          </g>
        ))}
        <path d="M100 13 Q101 24 108 25 Q101 26 100 37 Q99 26 92 25 Q99 24 100 13 M100 130 L103 135 L100 140 L97 135Z" />
      </motion.g>
    </svg>
  );
}
