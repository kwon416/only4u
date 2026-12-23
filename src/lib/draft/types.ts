// docs/gift-draft.schema.json과 같은 구조. 스키마를 바꾸면 이 파일도 함께 바꾼다.
import { DEFAULT_WRAP, type WrapId } from "./wrap.ts";

export const SCHEMA_VERSION = 1 as const;
export const RENDERER_VERSION = "xmas-v1" as const;

export type DraftPhoto = {
  id: string;
  assetId: string;
  caption: string;
};

export type GiftDraft = {
  schemaVersion: typeof SCHEMA_VERSION;
  rendererVersion: typeof RENDERER_VERSION;
  recipientName: string;
  senderName: string;
  photos: DraftPhoto[];
  letter: string;
  giftHint: string;
  /** 카드 디자인. 기존 문서에는 없을 수 있어 읽을 때 기본값을 채운다. */
  wrap: WrapId;
};

export function emptyDraft(): GiftDraft {
  return {
    schemaVersion: SCHEMA_VERSION,
    rendererVersion: RENDERER_VERSION,
    recipientName: "",
    senderName: "",
    photos: [],
    letter: "",
    giftHint: "",
    wrap: DEFAULT_WRAP,
  };
}
