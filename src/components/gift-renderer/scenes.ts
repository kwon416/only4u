import type { RenderGift, RenderPhoto } from "./types.ts";

export type Scene =
  | { kind: "cover"; key: string }
  | { kind: "photo"; key: string; photo: RenderPhoto; index: number }
  | { kind: "letter"; key: string }
  | { kind: "ending"; key: string };

export function getScenes(gift: RenderGift): Scene[] {
  return [
    { kind: "cover", key: "cover" },
    ...gift.photos.map((photo, index): Scene => ({ kind: "photo", key: `photo:${photo.id}`, photo, index })),
    { kind: "letter", key: "letter" },
    // 페이지 자체가 선물이라 마무리 장면은 항상 있다. 하나 더 전하는 말은 그 안에 보인다.
    { kind: "ending", key: "ending" },
  ];
}

export function getPhotoAlt(photo: RenderPhoto, index: number, total: number): string {
  return `사진 ${index + 1}/${total}${photo.caption ? `: ${photo.caption}` : ""}`;
}
