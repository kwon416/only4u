"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { STORY_PHOTO_MS, swipeAction, tapAction } from "./story";
import styles from "./StoryPhotos.module.css";

// 사진 스토리의 화면 조각들. 넘김 여부 판단은 story.ts의 순수 함수가 한다.

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** '동작 줄이기' 설정. 바뀌면 바로 따른다. 서버 렌더에서는 줄인 것으로 본다(자동 넘김 없음). */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => true);
}

function subscribeHidden(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** 탭이 백그라운드에 있으면 true */
export function usePageHidden(): boolean {
  return useSyncExternalStore(subscribeHidden, () => document.hidden, () => false);
}

/**
 * 위쪽 진행 막대. 지금 막대는 STORY_PHOTO_MS 동안 차오르고, 다 차면 onComplete를 부른다.
 * playing이 false면 그 자리에서 멈춘다(타이머 대신 막대 애니메이션 하나로 시간을 센다).
 */
export function StoryProgress({ total, current, playing, still, onComplete }: {
  total: number;
  current: number;
  playing: boolean;
  /** 자동 넘김이 없는 화면. 지금 막대를 가득 채워 둔다. */
  still: boolean;
  onComplete: () => void;
}) {
  return (
    <span className={styles.bars} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i === current ? `current-${current}` : i}
          className={i < current ? styles.done : i === current ? (still ? `${styles.current} ${styles.still}` : styles.current) : undefined}
          style={i === current ? { "--story-ms": `${STORY_PHOTO_MS}ms`, "--story-state": playing ? "running" : "paused" } as React.CSSProperties : undefined}
          onAnimationEnd={i === current && playing ? onComplete : undefined} />
      ))}
    </span>
  );
}

const HOLD_MS = 300;

/**
 * 사진 위 터치 영역. 왼쪽 1/3 탭은 이전, 나머지 탭은 다음, 좌우로 밀면 넘기고, 길게 누르면 잠시 멈춘다.
 * 안쪽의 버튼(사진 다시 시도 등)을 누른 것은 넘김으로 보지 않는다.
 */
export function StoryTapZone({ onAction, onHoldChange, children, tap = true, className }: {
  onAction: (action: "prev" | "next") => void;
  /** false면 좌우로 밀기만 받는다(편지처럼 읽는 장면). 탭·길게 누르기는 무시한다. */
  tap?: boolean;
  onHoldChange: (holding: boolean) => void;
  children: React.ReactNode;
  className?: string;
}) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const holdTimer = useRef<number | undefined>(undefined);

  // 누른 채 다음 장면으로 바뀌어도 멈춤이 남지 않게 한다
  const holdingRef = useRef(false);
  const onHoldChangeRef = useRef(onHoldChange);
  useEffect(() => {
    onHoldChangeRef.current = onHoldChange;
  });
  useEffect(() => () => {
    window.clearTimeout(holdTimer.current);
    if (holdingRef.current) onHoldChangeRef.current(false);
  }, []);

  const reset = () => {
    window.clearTimeout(holdTimer.current);
    start.current = null;
    if (holdingRef.current) {
      holdingRef.current = false;
      onHoldChange(false);
    }
  };

  return (
    <div
      className={[tap ? styles.tapZone : styles.swipeZone, className].filter(Boolean).join(" ")}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("button, a")) return;
        start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
        // 영역 밖에서 손을 떼도 pointerup을 받는다
        if (tap) event.currentTarget.setPointerCapture?.(event.pointerId);
        window.clearTimeout(holdTimer.current);
        if (tap) {
          holdTimer.current = window.setTimeout(() => {
            holdingRef.current = true;
            onHoldChange(true);
          }, HOLD_MS);
        }
      }}
      onPointerMove={(event) => {
        const s = start.current;
        if (!s || s.id !== event.pointerId) return;
        if (Math.abs(event.clientX - s.x) > 12 || Math.abs(event.clientY - s.y) > 12) {
          window.clearTimeout(holdTimer.current);
        }
      }}
      onPointerUp={(event) => {
        const s = start.current;
        if (!s || s.id !== event.pointerId) return;
        const wasHolding = holdingRef.current;
        reset();
        if (wasHolding) return;
        const dx = event.clientX - s.x;
        const dy = event.clientY - s.y;
        // 세로로 더 많이 움직였으면 화면을 스크롤한 것이다
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) return;
        const swipe = swipeAction(dx);
        if (swipe) return onAction(swipe);
        if (Math.abs(dx) > 12 || !tap) return;
        const box = event.currentTarget.getBoundingClientRect();
        onAction(tapAction(event.clientX - box.left, box.width));
      }}
      onPointerCancel={(event) => { if (start.current?.id === event.pointerId) reset(); }}
      onLostPointerCapture={(event) => { if (start.current?.id === event.pointerId) reset(); }}
      // 길게 누르기는 멈춤이므로 브라우저의 이미지 저장 메뉴를 항상 막는다.
      // 안드로이드는 pointercancel을 먼저 보내기도 해서 '누르는 중'인지로 판단하면 메뉴가 뜬다.
      onContextMenu={(event) => { if (tap) event.preventDefault(); }}
      // 마우스로 사진을 끌면 브라우저의 이미지 끌기가 시작돼 밀어 넘기기가 끊긴다
      onDragStart={(event) => event.preventDefault()}
    >
      {children}
    </div>
  );
}
