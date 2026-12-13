import { test } from "node:test";
import assert from "node:assert/strict";
import { myPageEntry, shouldAutoCreate } from "./auto-create.ts";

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

test("목록을 보여 줄 때 new=1이 남아 있으면 주소에서 지운다(삭제 뒤 새로고침에 새 선물이 생기지 않게)", () => {
  assert.equal(myPageEntry({ newParam: "1", isAnonymous: false, gifts: [g("draft")] }), "strip-param");
  assert.equal(myPageEntry({ newParam: "1", isAnonymous: true, gifts: [] }), "strip-param");
  assert.equal(myPageEntry({ newParam: "1", isAnonymous: false, gifts: [] }), "create");
  assert.equal(myPageEntry({ newParam: undefined, isAnonymous: false, gifts: [] }), "list");
});
