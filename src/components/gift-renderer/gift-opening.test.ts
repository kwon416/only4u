import assert from "node:assert/strict";
import test from "node:test";
import { beginOpening, finishOpening, openError, type OpeningState } from "./gift-opening.ts";
import type { RenderGift } from "./types.ts";

const idle = { status: "idle" } as const;
const loading = { status: "loading" } as const;
const gift: RenderGift = {
  recipientName: "종이별",
  senderName: "겨울새",
  photos: [{ id: "sample", src: "/dev/landscape.svg", width: 1200, height: 800, caption: "" }],
  letter: "합성 편지",
  giftHint: "",
  wrap: "snow-night",
};

test("대기 상태에서만 첫 요청을 시작하고 연타는 무시한다", () => {
  let state: OpeningState = idle;
  let calls = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    const next = beginOpening(state);
    if (!next) continue;
    state = next;
    calls++;
  }
  assert.equal(calls, 1);
  assert.deepEqual(state, loading);
});

test("성공한 선물은 보관하고 다시 요청하지 않는다", () => {
  const state = finishOpening({ ok: true, gift });
  assert.deepEqual(state, { status: "opened", gift });
  assert.equal(beginOpening(state), null);
});

test("재시도 가능한 실패는 서버 안내를 보존하고 다음 열기를 허용한다", () => {
  const state = finishOpening({ ok: false, retryable: true, message: "잠시 뒤 다시 시도해 주세요." });
  assert.deepEqual(state, { status: "failed", retryable: true, message: "잠시 뒤 다시 시도해 주세요." });
  assert.deepEqual(beginOpening(state), loading);
  assert.deepEqual(finishOpening({ ok: true, gift }), { status: "opened", gift });
});

test("열 수 없는 선물은 이유를 표시하고 재시도를 차단한다", () => {
  const state = finishOpening({ ok: false, retryable: false, message: "더 이상 열 수 없는 선물이에요." });
  assert.deepEqual(state, { status: "failed", retryable: false, message: "더 이상 열 수 없는 선물이에요." });
  assert.equal(beginOpening(state), null);
});

test("예외는 내부 정보 없이 재시도를 안내한다", () => {
  assert.deepEqual(openError(), {
    status: "failed",
    retryable: true,
    message: "선물을 열지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.",
  });
});
