import { test } from "node:test";
import assert from "node:assert/strict";
import { createViewSession, isShareToken, readViewSession, VIEW_SESSION_SECONDS, viewCookieName, viewCookiePath } from "./session.ts";
import { coverFromSnapshot, giftFromSnapshot } from "./gift.ts";

const SECRET = "test-secret";
const PUB = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const TOKEN = "A".repeat(42) + "_";
const NOW = Date.UTC(2026, 11, 24, 12);

test("공유 비밀값 형식", () => {
  assert.equal(isShareToken(TOKEN), true);
  assert.equal(isShareToken("A".repeat(42)), false);
  assert.equal(isShareToken("A".repeat(42) + "="), false);
  assert.equal(isShareToken(123), false);
});

test("수신 세션: 만든 값을 같은 공개본에서 읽는다", () => {
  const value = createViewSession(SECRET, PUB, TOKEN, NOW);
  assert.equal(readViewSession(SECRET, PUB, value, NOW + 1000), TOKEN);
  assert.equal(viewCookieName(PUB), `o4u_v_${PUB}`);
  assert.equal(viewCookiePath(PUB), `/api/view/media/${PUB}`);
});

test("수신 세션: 1시간 뒤·다른 공개본·다른 키·변조는 거부", () => {
  const value = createViewSession(SECRET, PUB, TOKEN, NOW);
  assert.equal(readViewSession(SECRET, PUB, value, NOW + VIEW_SESSION_SECONDS * 1000), null);
  assert.equal(readViewSession(SECRET, OTHER, value, NOW), null);
  assert.equal(readViewSession("other", PUB, value, NOW), null);
  const [payload, sig] = value.split(".");
  const forged = Buffer.from(JSON.stringify({ t: "B".repeat(43), e: 9999999999 })).toString("base64url");
  assert.equal(readViewSession(SECRET, PUB, `${forged}.${sig}`, NOW), null);
  assert.equal(readViewSession(SECRET, PUB, `${payload}.`, NOW), null);
  assert.equal(readViewSession(SECRET, PUB, undefined, NOW), null);
  assert.equal(readViewSession("", PUB, value, NOW), null);
  assert.equal(readViewSession(SECRET, "not-a-uuid", value, NOW), null);
});

test("스냅샷 → 렌더러 입력: 순서·설명·크기·프록시 주소", () => {
  const a1 = "aaaaaaaa-0000-4000-8000-000000000001";
  const a2 = "aaaaaaaa-0000-4000-8000-000000000002";
  const gift = giftFromSnapshot(
    {
      recipientName: "눈사람",
      senderName: "루돌프",
      photos: [
        { id: "p2", assetId: a2, caption: "두 번째" },
        { id: "p1", assetId: a1, caption: "" },
      ],
      letter: "첫 줄\n둘째 줄 🎄",
      giftHint: "",
    },
    PUB,
    new Map([
      [a1, { width: 800, height: 600 }],
      [a2, { width: 600, height: 900 }],
    ]),
  );
  assert.deepEqual(gift.photos.map((p) => [p.id, p.src, p.width, p.height, p.caption]), [
    ["p2", `/api/view/media/${PUB}/${a2}`, 600, 900, "두 번째"],
    ["p1", `/api/view/media/${PUB}/${a1}`, 800, 600, ""],
  ]);
  assert.equal(gift.letter, "첫 줄\n둘째 줄 🎄");
  assert.equal(gift.giftHint, "");
});

test("스냅샷 → 렌더러 입력: 크기가 없는 사진은 빼고, 이상한 값은 빈 문자열", () => {
  const gift = giftFromSnapshot({ photos: [{ id: "x", assetId: "missing", caption: 1 }], letter: null }, PUB, new Map());
  assert.equal(gift.photos.length, 0);
  assert.equal(gift.letter, "");
  assert.deepEqual(coverFromSnapshot({ recipientName: "별", senderName: 3 }), { recipientName: "별", senderName: "", wrap: "snow-night" });
});

test("스냅샷 포장: 없으면 snow-night, 있으면 표지·카드 모두 그 값", () => {
  assert.equal(coverFromSnapshot({ recipientName: "a", senderName: "b" }).wrap, "snow-night");
  assert.equal(coverFromSnapshot({ wrap: "pink" }).wrap, "snow-night");
  assert.equal(giftFromSnapshot({ wrap: "red-ribbon" }, PUB, new Map()).wrap, "red-ribbon");
});
