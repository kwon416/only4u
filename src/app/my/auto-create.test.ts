import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldAutoCreate } from "./auto-create.ts";

const g = (status: string, isExpired = false) => ({ status, isExpired });

test("소개에서 온 구글 사용자에게 유효한 선물이 없으면 바로 만든다", () => {
  assert.equal(shouldAutoCreate({ newParam: "1", isAnonymous: false, gifts: [] }), true);
  assert.equal(shouldAutoCreate({ newParam: "1", isAnonymous: false, gifts: [g("published", true)] }), true);
  assert.equal(shouldAutoCreate({ newParam: "1", isAnonymous: false, gifts: [g("suspended")] }), true);
});

test("소개에서 오지 않았거나, 익명이거나, 유효한 선물이 있으면 목록을 보여 준다", () => {
  assert.equal(shouldAutoCreate({ newParam: undefined, isAnonymous: false, gifts: [] }), false);
  assert.equal(shouldAutoCreate({ newParam: "1", isAnonymous: true, gifts: [] }), false);
  assert.equal(shouldAutoCreate({ newParam: "1", isAnonymous: false, gifts: [g("draft")] }), false);
});
