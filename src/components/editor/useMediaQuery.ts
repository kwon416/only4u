"use client";

import { useSyncExternalStore } from "react";

/** CSS 미디어 쿼리가 맞는지. 서버 렌더링과 첫 화면은 false(휴대폰 기준)로 그린다. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
