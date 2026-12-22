import type { Scene } from "./scenes.ts";

// 사진 스토리 넘김 규칙. 화면 코드(StoryPhotos)가 이 판단만 따른다.

/** 사진 한 장을 보여 주는 시간. 사진이 다 불러와진 뒤부터 센다. */
export const STORY_PHOTO_MS = 5000;

export type Playback = "auto" | "paused" | "still";

export type AutoAdvanceInput = {
  /** auto: 자동 넘김, paused: 잠시 멈춤, still: 자동 넘김 없음(작성 칸 옆 미리보기) */
  playback: Playback;
  sceneKind: Scene["kind"];
  reducedMotion: boolean;
  /** 탭이 백그라운드(document.hidden) */
  hidden: boolean;
  /** 사진을 길게 누르는 중 */
  holding: boolean;
  /** 지금 사진을 다 불러옴(불러오는 중·실패면 false) */
  photoReady: boolean;
};

/** 인스타 스토리처럼 직접 넘긴 뒤에도 계속 자동으로 넘어간다. 멈춤은 길게 누르기뿐이다(2026-12-14 결정). */
export function canAutoAdvance(i: AutoAdvanceInput): boolean {
  return i.playback === "auto" && i.sceneKind === "photo" && i.photoReady
    && !i.reducedMotion && !i.hidden && !i.holding;
}

/** 사진 위를 누른 위치. 왼쪽 1/3은 이전, 나머지는 다음. */
export function tapAction(x: number, width: number): "prev" | "next" {
  return x < width / 3 ? "prev" : "next";
}

/** 좌우로 민 거리(px). 왼쪽으로 밀면 다음. */
export function swipeAction(dx: number, threshold = 48): "prev" | "next" | null {
  if (dx <= -threshold) return "next";
  if (dx >= threshold) return "prev";
  return null;
}
