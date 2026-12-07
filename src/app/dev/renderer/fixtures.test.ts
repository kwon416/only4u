import test from "node:test";
import assert from "node:assert/strict";
import { longLetter, sixPhotoGift } from "./fixtures.ts";

test("긴 편지 사례는 줄바꿈과 이모지를 포함한 인지 문자 2,000자다", () => {
  assert.equal([...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(longLetter)].length, 2000);
  assert.ok(longLetter.includes("\n\n"));
  assert.ok(longLetter.includes("👨‍👩‍👧‍👦"));
});

test("여섯 장 사례에는 서로 다른 비율과 실패 주소가 포함된다", () => {
  assert.equal(sixPhotoGift.photos.length, 6);
  assert.equal(new Set(sixPhotoGift.photos.map((photo) => photo.id)).size, 6);
  assert.ok(sixPhotoGift.photos.some((photo) => photo.width < photo.height));
  assert.ok(sixPhotoGift.photos.some((photo) => photo.width > photo.height));
  assert.equal(sixPhotoGift.photos.filter((photo) => photo.src.includes("intentionally-missing")).length, 1);
});
