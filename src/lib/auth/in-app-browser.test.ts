import { test } from "node:test";
import assert from "node:assert/strict";
import { detectInAppBrowser, kakaoOpenExternalUrl } from "./in-app-browser.ts";

test("인앱 브라우저 감지", () => {
  assert.equal(detectInAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 25.1.0"), "kakaotalk");
  assert.equal(detectInAppBrowser("Mozilla/5.0 (Linux; Android 15; SM-S928N Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 KAKAOTALK/25.1.0 (INAPP)"), "kakaotalk");
  assert.equal(detectInAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0"), "instagram");
  assert.equal(detectInAppBrowser("Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36"), "other-webview");
});

test("일반 브라우저는 감지하지 않음", () => {
  assert.equal(detectInAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"), null);
  assert.equal(detectInAppBrowser("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"), null);
  assert.equal(detectInAppBrowser(null), null);
});

test("카카오톡 외부 브라우저 링크는 주소를 인코딩", () => {
  assert.equal(kakaoOpenExternalUrl("https://a.example/start?x=1"), "kakaotalk://web/openExternal?url=https%3A%2F%2Fa.example%2Fstart%3Fx%3D1");
});

test("네이버·페이스북·라인 인앱과 데스크톱 Chrome을 구분한다", () => {
  const mobile = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
  assert.equal(detectInAppBrowser(mobile + " NAVER(inapp; search; 1200; 12.0.0)"), "naver");
  assert.equal(detectInAppBrowser(mobile + " [FBAN/FBIOS;FBAV/492.0.0.54.80;]"), "facebook");
  assert.equal(detectInAppBrowser(mobile + " Line/14.20.0"), "line");
  assert.equal(detectInAppBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"), null);
});
