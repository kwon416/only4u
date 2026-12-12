"use client";

import { useSyncExternalStore } from "react";

// 눈 내리기 켜고 끄기. 사용자가 고른 값은 이 브라우저에만 남긴다(개인 내용 없음).
// 고른 적이 없으면 동작 줄이기 설정을 따른다: 줄이기면 끈 상태로 시작한다.
const KEY = "only4u.snow";
const EVENT = "only4u:snow";
const REDUCE = "(prefers-reduced-motion: reduce)";
// 저장소를 쓸 수 없는 브라우저(일부 인앱·사생활 보호 모드)에서는 이 화면 동안만 기억한다.
let memory: "on" | "off" | null = null;

function readStored(): "on" | "off" | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "on" || value === "off" ? value : memory;
  } catch {
    return memory;
  }
}

function snapshot(): boolean {
  const stored = readStored();
  if (stored) return stored === "on";
  return !window.matchMedia(REDUCE).matches;
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(REDUCE);
  media.addEventListener("change", onChange);
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** 서버 렌더와 첫 화면에서는 꺼진 상태로 두고, 브라우저에서 설정을 읽은 뒤 켠다. */
export function useSnowEnabled(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

export function setSnowEnabled(enabled: boolean) {
  memory = enabled ? "on" : "off";
  try {
    window.localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    // memory 값으로 이 화면 동안 유지한다.
  }
  window.dispatchEvent(new Event(EVENT));
}
