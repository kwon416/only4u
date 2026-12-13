import { test } from "node:test";
import assert from "node:assert/strict";
import { publishedIdsOrEmpty } from "./published-ids.ts";

test("공개본 사진 ID 조회가 실패하면 빈 목록(동의를 다시 묻는 쪽)으로 계속한다", () => {
  assert.deepEqual(publishedIdsOrEmpty({ data: null, error: { code: "PGRST202" } }), []);
});

test("조회 결과가 배열이면 그대로, 아니면 빈 목록", () => {
  assert.deepEqual(publishedIdsOrEmpty({ data: ["a", "b"], error: null }), ["a", "b"]);
  assert.deepEqual(publishedIdsOrEmpty({ data: null, error: null }), []);
});
