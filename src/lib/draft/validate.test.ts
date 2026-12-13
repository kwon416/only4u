import { test } from "node:test";
import assert from "node:assert/strict";
import { graphemeLength, isBlank } from "./text.ts";
import { validateForPublish } from "./validate.ts";
import { emptyDraft, type GiftDraft } from "./types.ts";

const uuid = (n: number) => `${String(n).repeat(8)}-1111-4111-8111-111111111111`;

function validDraft(): GiftDraft {
  return {
    ...emptyDraft(),
    recipientName: "눈사람",
    senderName: "루돌프",
    photos: [{ id: uuid(1), assetId: uuid(2), caption: "" }],
    letter: "메리 크리스마스!\n고마워요.",
  };
}

test("한글·이모지 조합을 한 글자로 센다", () => {
  assert.equal(graphemeLength("눈사람"), 3);
  assert.equal(graphemeLength("👨‍👩‍👧‍👦"), 1);
  assert.equal(graphemeLength("🎄⛄"), 2);
  // 분리형(NFD) 한글도 NFC와 같은 길이
  assert.equal(graphemeLength("눈사람".normalize("NFD")), 3);
});

test("공백만 있는 입력은 빈 값", () => {
  assert.equal(isBlank(" \n\t　"), true);
  assert.equal(isBlank(" 가 "), false);
});

test("정상 초안은 오류 없음", () => {
  assert.deepEqual(validateForPublish(validDraft()), []);
});

test("필수값 누락을 필드별로 알린다", () => {
  assert.deepEqual(validateForPublish(emptyDraft()), [
    { path: "recipientName", message: "받는 사람 별명을 입력해 주세요." },
    { path: "senderName", message: "보내는 사람 별명을 입력해 주세요." },
    { path: "photos", message: "사진을 1장 이상 넣어 주세요." },
    { path: "letter", message: "전하고 싶은 마음을 입력해 주세요." },
  ]);
});

test("경계값: 별명 20자 통과, 21자 실패", () => {
  const ok = { ...validDraft(), recipientName: "가".repeat(20) };
  assert.deepEqual(validateForPublish(ok), []);
  const over = { ...validDraft(), recipientName: "가".repeat(21) };
  assert.equal(validateForPublish(over)[0].path, "recipientName");
});

test("편지 2,000자는 이모지 조합 포함해 인지 문자로 센다", () => {
  const ok = { ...validDraft(), letter: "👨‍👩‍👧‍👦".repeat(2000) };
  assert.deepEqual(validateForPublish(ok), []);
  const over = { ...validDraft(), letter: "👨‍👩‍👧‍👦".repeat(2001) };
  assert.equal(validateForPublish(over)[0].path, "letter");
});

test("사진 12장 통과, 13장 실패, 중복 사진 실패", () => {
  const six = { ...validDraft(), photos: Array.from({ length: 12 }, (_, i) => i + 1).map((n) => ({ id: uuid(n), assetId: uuid(n + 1), caption: "" })) };
  // assetId가 다음 항목 id와 겹쳐도 서로 다른 필드라 문제없다
  assert.deepEqual(validateForPublish(six), []);
  const seven = { ...six, photos: [...six.photos, { id: uuid(13), assetId: uuid(14), caption: "" }] };
  assert.equal(validateForPublish(seven)[0].path, "photos");
  const dup = { ...validDraft(), photos: [validDraft().photos[0], validDraft().photos[0]] };
  assert.equal(validateForPublish(dup)[0].path, "photos.1");
});

test("선택 항목: 사진 설명 80자·힌트 200자 상한", () => {
  const d = validDraft();
  d.photos[0].caption = "가".repeat(81);
  d.giftHint = "가".repeat(201);
  assert.deepEqual(
    validateForPublish(d).map((e) => e.path),
    ["photos.0.caption", "giftHint"],
  );
});
