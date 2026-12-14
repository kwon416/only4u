import type { Scene } from "./scenes.ts";

// 사진 스토리 넘김 규칙. 화면 코드(StoryPhotos)가 이 판단만 따른다.

/** 사진 한 장을 보여 주는 시간. 사진이 다 불러와진 뒤부터 센다. */
export const STORY_PHOTO_MS = 5000;

export type AutoAdvanceInput = {
  mode: "preview" | "recipient";
  sceneKind: Scene["kind"];
  reducedMotion: boolean;
  /** 탭이 백그라운드(document.hidden) */
  hidden: boolean;
  /** 일시정지 버튼·스페이스로 멈춤 */
  userPaused: boolean;
  /** 사진을 길게 누르는 중 */
  holding: boolean;
  /** 지금 사진을 다 불러옴(불러오는 중·실패면 false) */
  photoReady: boolean;
  /** 이전·다음 버튼이나 키보드로 직접 넘김. 스크린리더 사용자가 읽는 도중 넘어가지 않게 이후 자동 넘김을 멈춘다. */
  manualControl: boolean;
};

export function canAutoAdvance(i: AutoAdvanceInput): boolean {
  return i.mode === "recipient" && i.sceneKind === "photo" && i.photoReady
    && !i.reducedMotion && !i.hidden && !i.userPaused && !i.holding && !i.manualControl;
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
