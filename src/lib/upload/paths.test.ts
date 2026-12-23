import assert from "node:assert/strict";
import { test } from "node:test";
import { displayPath, thumbnailPath } from "./paths.ts";

test("썸네일은 표시용 사진과 같은 카드 폴더에 둔다", () => {
  assert.equal(thumbnailPath(displayPath("g1", "a1")), "display/g1/a1.thumb.webp");
});
