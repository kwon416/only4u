import { test } from "node:test";
import assert from "node:assert/strict";
import { estimatePublishExpiry, publishExpiryNotice } from "./publish-expiry.ts";

test("서버 시각에서 서울 자정 경계를 넘겨 비로그인 7일 예정일을 계산한다", () => {
  const serverNow = Date.parse("2026-12-21T23:59:59+09:00");
  const before = estimatePublishExpiry(serverNow, 0, true);
  const after = estimatePublishExpiry(serverNow, 2_000, true);
  assert.equal(before, "2026-12-28T14:59:59.000Z");
  assert.equal(after, "2026-12-28T15:00:01.000Z");
  assert.match(publishExpiryNotice(null, null, before).date!, /12월 28일.*23:59/);
  assert.match(publishExpiryNotice(null, null, after).date!, /12월 29일.*00:00/);
});

test("구글 로그인 제작자는 서버 시각 기준 30일로 계산한다", () => {
  const serverNow = Date.parse("2026-12-21T23:59:59+09:00");
  assert.equal(estimatePublishExpiry(serverNow, 2_000, false), "2027-01-20T15:00:01.000Z");
});

test("서버의 발행 응답이 자정을 넘겼으면 확정일을 표시한다", () => {
  const estimated = "2026-12-28T14:59:59.000Z";
  const confirmed = "2026-12-28T15:00:01.000Z";
  assert.match(publishExpiryNotice(null, null, estimated).date!, /12월 28일.*23:59/);
  assert.equal(publishExpiryNotice(null, null, estimated).exact, false);
  const result = publishExpiryNotice(null, confirmed, estimated);
  assert.match(result.date!, /12월 29일.*00:00/);
  assert.equal(result.exact, true);
});

test("재발행의 기존 만료일을 유지하고 서버 시각을 받기 전에는 날짜를 추측하지 않는다", () => {
  const existing = "2026-12-28T14:59:59.000Z";
  const estimated = "2026-12-31T15:00:01.000Z";
  assert.deepEqual(publishExpiryNotice(null, null, null), { date: null, exact: false });
  const original = publishExpiryNotice(existing, null, estimated);
  assert.match(original.date!, /12월 28일.*23:59/);
  assert.equal(original.exact, true);
  assert.deepEqual(publishExpiryNotice(existing, existing, estimated), original);
});
