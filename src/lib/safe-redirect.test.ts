import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNextPath } from "./safe-redirect.ts";

test("콜백은 같은 사이트 경로만 허용한다", () => {
  for (const path of ["//example.org", "/\\example.org", "/\t/example.org", "/\n\\example.org",
    "https://example.org", "/%2fexample.org", "/%5Cexample.org", "%2F%2Fexample.org"]) {
    assert.equal(safeNextPath(path, "/my"), "/my");
  }
  assert.equal(safeNextPath("/my?tab=drafts#top"), "/my?tab=drafts#top");
});
