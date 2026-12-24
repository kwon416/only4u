import assert from "node:assert/strict";
import test from "node:test";
import { subjectParticle } from "./particle.ts";

test("받침이 있으면 이, 없으면 가를 붙인다", () => {
  assert.equal(subjectParticle("수연"), "이");
  assert.equal(subjectParticle("겨울새"), "가");
  assert.equal(subjectParticle("솔방울 "), "이");
});

test("한글로 끝나지 않는 별명은 님이로 받는다", () => {
  assert.equal(subjectParticle("Sam"), "님이");
  assert.equal(subjectParticle("눈송이🎄"), "님이");
  assert.equal(subjectParticle(""), "님이");
});
