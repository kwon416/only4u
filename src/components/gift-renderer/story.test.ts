import assert from "node:assert/strict";
import test from "node:test";
import { STORY_PHOTO_MS, canAutoAdvance, swipeAction, tapAction, type AutoAdvanceInput } from "./story.ts";

const base: AutoAdvanceInput = {
  playback: "auto", sceneKind: "photo", reducedMotion: false, hidden: false,
  holding: false, photoReady: true,
};

test("사진당 5초", () => {
  assert.equal(STORY_PHOTO_MS, 5000);
});

test("불러온 사진에서만 자동으로 넘어간다", () => {
  assert.equal(canAutoAdvance(base), true);
});

const blockers: [string, Partial<AutoAdvanceInput>][] = [
  ["작성 칸 옆 미리보기", { playback: "still" }],
  ["미리보기에서 발행 영역을 보는 중", { playback: "paused" }],
  ["편지 장면", { sceneKind: "letter" }],
  ["마무리 장면", { sceneKind: "ending" }],
  ["동작 줄이기", { reducedMotion: true }],
  ["탭이 숨겨짐", { hidden: true }],
  ["길게 누르는 중", { holding: true }],
  ["사진 불러오는 중·실패", { photoReady: false }],
];
for (const [label, change] of blockers) {
  test(`자동 넘김 멈춤: ${label}`, () => {
    assert.equal(canAutoAdvance({ ...base, ...change }), false);
  });
}

test("왼쪽 1/3을 누르면 이전, 나머지는 다음", () => {
  assert.equal(tapAction(99, 300), "prev");
  assert.equal(tapAction(100, 300), "next");
  assert.equal(tapAction(299, 300), "next");
});

test("왼쪽으로 밀면 다음, 오른쪽으로 밀면 이전, 짧으면 무시", () => {
  assert.equal(swipeAction(-60), "next");
  assert.equal(swipeAction(60), "prev");
  assert.equal(swipeAction(20), null);
  assert.equal(swipeAction(-48), "next");
});

test("직접 넘긴 뒤에도 인스타 스토리처럼 계속 자동으로 넘어간다(멈춤 입력이 없다)", () => {
  assert.deepEqual(Object.keys(base).sort(), ["hidden", "holding", "photoReady", "playback", "reducedMotion", "sceneKind"]);
  assert.equal(canAutoAdvance({ ...base, manualControl: true, userPaused: true } as AutoAdvanceInput), true);
});
