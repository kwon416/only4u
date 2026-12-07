import type { RenderGift, RenderPhoto } from "./types.ts";

export type Scene =
  | { kind: "cover"; key: string }
  | { kind: "photo"; key: string; photo: RenderPhoto; index: number }
  | { kind: "letter"; key: string }
  | { kind: "hint"; key: string };

export function getScenes(gift: RenderGift): Scene[] {
  return [
    { kind: "cover", key: "cover" },
    ...gift.photos.map((photo, index): Scene => ({ kind: "photo", key: `photo:${photo.id}`, photo, index })),
    { kind: "letter", key: "letter" },
    ...(gift.giftHint === "" ? [] : [{ kind: "hint", key: "hint" } as const]),
  ];
}

export function getPhotoAlt(photo: RenderPhoto, index: number, total: number): string {
  return `사진 ${index + 1}/${total}${photo.caption ? `: ${photo.caption}` : ""}`;
}
