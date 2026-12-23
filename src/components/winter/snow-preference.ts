"use client";

import { useSyncExternalStore } from "react";

// 눈은 기기의 동작 줄이기 설정만 따른다. 화면에 따로 켜고 끄는 버튼은 두지 않는다(2026-12-23 결정).
const REDUCE = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(REDUCE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** 서버 렌더와 첫 화면에서는 꺼진 상태로 두고, 브라우저에서 설정을 읽은 뒤 켠다. */
export function useSnowEnabled(): boolean {
  return useSyncExternalStore(subscribe, () => !window.matchMedia(REDUCE).matches, () => false);
}
