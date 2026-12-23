import { test } from "node:test";
import assert from "node:assert/strict";
import { myPageEntry } from "./auto-create.ts";

test("내 카드 화면은 카드를 만들지 않는다: 예전 new=1 주소는 지우고 목록을 보여 준다", () => {
  assert.equal(myPageEntry({ newParam: "1" }), "strip-param");
  assert.equal(myPageEntry({ newParam: ["1", "1"] }), "strip-param");
  assert.equal(myPageEntry({ newParam: undefined }), "list");
});
