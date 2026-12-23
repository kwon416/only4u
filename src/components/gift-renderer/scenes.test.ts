import assert from "node:assert/strict";
import test from "node:test";
import { getScenes, getPhotoAlt } from "./scenes.ts";
import type { RenderGift } from "./types.ts";

const gift: RenderGift = {
  recipientName: "눈송이", senderName: "솔방울",
  photos: [{ id: "one", src: "/dev/landscape.svg", width: 1200, height: 800, caption: "합성 사진" }],
  letter: "첫 줄\n둘째 줄 🎄", giftHint: "종이 상자를 찾아보세요.", wrap: "snow-night",
};

test("한 장 카드는 표지, 사진, 편지, 마무리 순서로 읽는다", () => {
  assert.deepEqual(getScenes(gift).map((scene) => scene.kind), ["cover", "photo", "letter", "ending"]);
});

test("열두 사진의 입력 순서와 번호를 보존한다", () => {
  const photos = Array.from({ length: 12 }, (_, index) => ({ ...gift.photos[0], id: String(index) }));
  const scenes = getScenes({ ...gift, photos });
  assert.equal(scenes.length, 15);
  assert.deepEqual(scenes.filter((scene) => scene.kind === "photo").map((scene) => [scene.photo.id, scene.index]),
    photos.map((p, i) => [p.id, i]));
  assert.deepEqual(scenes.slice(-2).map((scene) => scene.kind), ["letter", "ending"]);
});

test("하나 더 전하는 말이 비어도 마무리 장면은 항상 있다", () => {
  assert.deepEqual(getScenes({ ...gift, giftHint: "" }).map((scene) => scene.kind), ["cover", "photo", "letter", "ending"]);
  assert.equal(getScenes(gift).at(-1)?.key, "ending");
});

test("작성 중 사진이 없어도 편지를 읽을 수 있다", () => {
  assert.deepEqual(getScenes({ ...gift, photos: [], giftHint: "" }).map((scene) => scene.kind), ["cover", "letter", "ending"]);
});

test("설명 유무에 따라 사진 대체 텍스트를 만든다", () => {
  assert.equal(getPhotoAlt(gift.photos[0], 1, 6), "사진 2/6: 합성 사진");
  assert.equal(getPhotoAlt({ ...gift.photos[0], caption: "" }, 0, 1), "사진 1/1");
});
