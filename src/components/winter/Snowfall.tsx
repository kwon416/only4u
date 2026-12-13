"use client";

import { useEffect, useRef } from "react";
import { useSnowEnabled } from "./snow-preference";
import styles from "./winter.module.css";

type Flake = { x: number; y: number; r: number; speed: number; sway: number; phase: number; layer: number };

// 눈송이는 흐린 점이라 고해상도로 그려도 차이가 거의 없다. 캔버스 픽셀 수와 프레임을 줄여 휴대폰 부담을 낮춘다.
const MAX_PIXEL_RATIO = 1;
const FRAME_MS = 1000 / 30;

// 먼 눈(작고 또렷), 중간 눈, 가까운 눈(크고 흐림) 세 겹. 크기는 CSS 픽셀 기준.
const LAYERS = [
  { share: 0.55, r: [0.8, 1.6], speed: [14, 24], alpha: 0.9 },
  { share: 0.33, r: [1.8, 2.8], speed: [26, 40], alpha: 0.75 },
  { share: 0.12, r: [3.4, 5], speed: [44, 60], alpha: 0.45 },
] as const;

const between = (min: number, max: number) => min + Math.random() * (max - min);

function makeFlakes(width: number, height: number, density: number): Flake[] {
  // 화면이 작을수록 적게, 휴대폰은 45개 안팎에서 멈춘다.
  const limit = width < 640 ? 45 : 90;
  const count = Math.round(Math.min(limit, (width * height) / 9000) * density);
  const flakes: Flake[] = [];
  LAYERS.forEach((layer, index) => {
    const n = Math.round(count * layer.share);
    for (let i = 0; i < n; i += 1) {
      flakes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: between(layer.r[0], layer.r[1]),
        speed: between(layer.speed[0], layer.speed[1]),
        sway: between(6, 18),
        phase: Math.random() * Math.PI * 2,
        layer: index,
      });
    }
  });
  return flakes;
}

/**
 * 부모 영역 안에 눈을 내린다. 장식이므로 화면 읽기 프로그램과 포인터에서 숨긴다.
 * 꺼져 있거나, 탭이 보이지 않거나, 영역이 화면 밖이면 그리지 않는다.
 */
export function Snowfall({ density = 1 }: { density?: number }) {
  const enabled = useSnowEnabled();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!enabled || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;
    let visible = true;
    let started = false;
    const color = getComputedStyle(canvas).color || "rgb(255, 253, 247)";

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      // 휴대폰 주소창이 접히며 높이만 바뀔 때는 눈송이를 다시 만들지 않는다.
      const widthChanged = rect.width !== width;
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (widthChanged || flakes.length === 0) flakes = makeFlakes(width, height, density);
    };

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      // 30fps로 충분하다. 화면 주사율이 높아도 그 이상 그리지 않는다.
      if (last && time - last < FRAME_MS - 1) return;
      // 탭 전환 뒤 한꺼번에 떨어지지 않도록 한 프레임 간격을 제한한다.
      const dt = last ? Math.min((time - last) / 1000, 0.1) : 0;
      last = time;
      context.clearRect(0, 0, width, height);
      context.fillStyle = color;
      // 겹마다 경로 하나로 모아 한 번에 채운다.
      LAYERS.forEach((layer, index) => {
        context.globalAlpha = layer.alpha;
        context.beginPath();
        for (const flake of flakes) {
          if (flake.layer !== index) continue;
          flake.y += flake.speed * dt;
          flake.phase += dt * 0.8;
          if (flake.y - flake.r > height) {
            flake.y = -flake.r;
            flake.x = Math.random() * width;
          }
          const x = flake.x + Math.sin(flake.phase) * flake.sway;
          context.moveTo(x + flake.r, flake.y);
          context.arc(x, flake.y, flake.r, 0, Math.PI * 2);
        }
        context.fill();
      });
    };

    const run = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (started && visible && !document.hidden) frame = requestAnimationFrame(draw);
    };

    const resizeObserver = new ResizeObserver(() => { resize(); run(); });
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
    document.addEventListener("visibilitychange", run);

    // 첫 화면과 글자가 먼저 보이도록, 눈은 브라우저가 한가할 때 시작한다.
    const start = () => {
      started = true;
      resize();
      resizeObserver.observe(canvas);
      intersection.observe(canvas);
      run();
    };
    // 일부 iOS Safari에는 requestIdleCallback이 없다.
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = hasIdle ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 400);

    return () => {
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", run);
      context.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [enabled, density]);

  return <canvas ref={canvasRef} className={styles.snowfall} hidden={!enabled} aria-hidden="true" />;
}
