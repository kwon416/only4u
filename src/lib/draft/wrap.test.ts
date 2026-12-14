import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WRAP, WRAP_IDS, isWrapId, wrapOrDefault } from "./wrap.ts";

test("포장 ID는 세 가지, 기본은 snow-night", () => {
  assert.deepEqual([...WRAP_IDS], ["snow-night", "red-ribbon", "fireplace"]);
  assert.equal(DEFAULT_WRAP, "snow-night");
});

test("isWrapId는 알려진 값만 받는다", () => {
  assert.equal(isWrapId("red-ribbon"), true);
  assert.equal(isWrapId("pink"), false);
  assert.equal(isWrapId(undefined), false);
});

test("wrapOrDefault는 없거나 모르는 값이면 기본 포장", () => {
  assert.equal(wrapOrDefault(undefined), "snow-night");
  assert.equal(wrapOrDefault("fireplace"), "fireplace");
  assert.equal(wrapOrDefault(3), "snow-night");
});
