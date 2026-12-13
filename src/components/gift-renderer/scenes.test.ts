import assert from "node:assert/strict";
import test from "node:test";
import { getScenes, getPhotoAlt } from "./scenes.ts";
import type { RenderGift } from "./types.ts";

const gift: RenderGift = {
  recipientName: "눈송이", senderName: "솔방울",
  photos: [{ id: "one", src: "/dev/landscape.svg", width: 1200, height: 800, caption: "합성 사진" }],
  letter: "첫 줄\n둘째 줄 🎄", giftHint: "종이 상자를 찾아보세요.", wrap: "snow-night",
};

test("한 장 선물은 표지, 사진, 편지, 힌트 순서로 읽는다", () => {
  assert.deepEqual(getScenes(gift).map((scene) => scene.kind), ["cover", "photo", "letter", "hint"]);
});

test("여섯 사진의 입력 순서와 번호를 보존한다", () => {
  const photos = Array.from({ length: 6 }, (_, index) => ({ ...gift.photos[0], id: String(index) }));
  const scenes = getScenes({ ...gift, photos });
  assert.equal(scenes.length, 9);
  assert.deepEqual(scenes.filter((scene) => scene.kind === "photo").map((scene) => [scene.photo.id, scene.index]),
    [["0", 0], ["1", 1], ["2", 2], ["3", 3], ["4", 4], ["5", 5]]);
  assert.deepEqual(scenes.slice(-2).map((scene) => scene.kind), ["letter", "hint"]);
});

test("빈 힌트는 장면과 진행 총수에서 빠진다", () => {
  assert.deepEqual(getScenes({ ...gift, giftHint: "" }).map((scene) => scene.kind), ["cover", "photo", "letter"]);
});

test("작성 중 사진이 없어도 편지를 읽을 수 있다", () => {
  assert.deepEqual(getScenes({ ...gift, photos: [], giftHint: "" }).map((scene) => scene.kind), ["cover", "letter"]);
});

test("설명 유무에 따라 사진 대체 텍스트를 만든다", () => {
  assert.equal(getPhotoAlt(gift.photos[0], 1, 6), "사진 2/6: 합성 사진");
  assert.equal(getPhotoAlt({ ...gift.photos[0], caption: "" }, 0, 1), "사진 1/1");
});
