import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublicPage, publicPageUrl } from "./public-pages.ts";

const origin = "https://only4u.example";

test("공개 화면만 통계에 포함한다", () => {
  for (const path of ["/", "/start", "/privacy", "/report"]) assert.equal(isPublicPage(path), true, path);
  for (const path of [null, "/g", "/create", "/create/abc", "/share/abc", "/my", "/login-error", "/start/abc"]) {
    assert.equal(isPublicPage(path), false, String(path));
  }
});

test("선물 링크와 제작 화면 주소는 보내지 않는다", () => {
  for (const path of ["/g#secret-token", "/g", "/create/gift-id", "/share/gift-id", "/my?saved=1"]) {
    assert.equal(publicPageUrl(origin + path), null, path);
  }
});

test("공개 화면 주소에서도 ?와 # 뒤를 지운다", () => {
  assert.equal(publicPageUrl(`${origin}/?a=secret#token`), `${origin}/`);
  assert.equal(publicPageUrl(`${origin}/start?next=/create/gift-id`), `${origin}/start`);
});

test("주소로 읽을 수 없는 값은 보내지 않는다", () => {
  assert.equal(publicPageUrl("not-a-url"), null);
});
