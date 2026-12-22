// 편집기 화면 상태 ↔ 초안 문서 변환. React와 분리해 단위 테스트한다.
import { LIMITS, PHOTO_FILE } from "../../lib/draft/limits.ts";
import { RENDERER_VERSION, SCHEMA_VERSION, type GiftDraft } from "../../lib/draft/types.ts";
import type { WrapId } from "../../lib/draft/wrap.ts";
import type { PhotoFailure } from "../../lib/upload/messages.ts";
import type { RenderGift } from "../gift-renderer/types.ts";

export type PhotoUpload = {
  stage: "uploading" | "processing" | "failed";
  /** 원본 전송 진행률 0~1 */
  progress: number;
  /** 다시 시도에 쓰는 파일. 새로고침하면 사라진다. */
  file: File | null;
  failure: PhotoFailure | null;
};

export type PhotoItem = {
  /** 초안 문서의 사진 항목 id(화면 key로도 쓴다) */
  id: string;
  /** 처리 완료된 사진. 없으면 아직 초안에 들어가지 않은 새 사진 */
  assetId: string | null;
  width: number | null;
  height: number | null;
  caption: string;
  /** 원본 크기(합계 60MB 확인용). 이 세션에서 올린 사진은 파일 크기, 다시 연 초안의 사진은 서버에 기록된 크기. 모르면 0 */
  bytes: number;
  /** 진행 중이거나 실패한 업로드(새 사진 또는 교체) */
  upload: PhotoUpload | null;
  /** 초안에는 있지만 사진을 찾을 수 없거나 처리되지 않은 상태 */
  missing: boolean;
};

export type EditorFields = {
  recipientName: string;
  senderName: string;
  letter: string;
  giftHint: string;
  wrap: WrapId;
  photos: PhotoItem[];
};

export type DraftAssets = Record<string, { state: string; width: number | null; height: number | null; bytes?: number }>;

export function fieldsFromDraft(doc: GiftDraft, assets: DraftAssets): EditorFields {
  return {
    recipientName: doc.recipientName,
    senderName: doc.senderName,
    letter: doc.letter,
    giftHint: doc.giftHint,
    wrap: doc.wrap,
    photos: doc.photos.map((p) => {
      const a = assets[p.assetId];
      const ready = a?.state === "ready" && !!a.width && !!a.height;
      return {
        id: p.id,
        assetId: p.assetId,
        width: ready ? a.width : null,
        height: ready ? a.height : null,
        caption: p.caption,
        // 다시 연 초안에서도 합계 60MB 검사가 빠지지 않게 서버에 기록된 원본 크기를 쓴다.
        bytes: a?.bytes ?? 0,
        upload: null,
        missing: !ready,
      };
    }),
  };
}

/** 저장할 초안 문서. 처리가 끝난 사진만 화면 순서대로 넣는다. */
export function draftFromFields(f: EditorFields): GiftDraft {
  return {
    schemaVersion: SCHEMA_VERSION,
    rendererVersion: RENDERER_VERSION,
    recipientName: f.recipientName,
    senderName: f.senderName,
    photos: f.photos
      .filter((p) => p.assetId !== null)
      .map((p) => ({ id: p.id, assetId: p.assetId as string, caption: p.caption })),
    letter: f.letter,
    giftHint: f.giftHint,
    wrap: f.wrap,
  };
}

/** 미리보기용. 처리가 끝나 크기를 아는 사진만 보여 준다. */
export function renderGiftFromFields(f: EditorFields, imageUrl: (assetId: string) => string): RenderGift {
  return {
    recipientName: f.recipientName,
    senderName: f.senderName,
    photos: f.photos
      .filter((p) => p.assetId && p.width && p.height && !p.missing)
      .map((p) => ({ id: p.id, src: imageUrl(p.assetId as string), width: p.width as number, height: p.height as number, caption: p.caption })),
    letter: f.letter,
    giftHint: f.giftHint,
    wrap: f.wrap,
  };
}

export function movePhoto(photos: PhotoItem[], index: number, delta: -1 | 1): PhotoItem[] {
  const target = index + delta;
  if (index < 0 || index >= photos.length || target < 0 || target >= photos.length) return photos;
  const next = photos.slice();
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** 뺀 사진을 원래 자리에 되돌린다. 이미 있거나 장수·합계 제한을 넘으면 null */
export function restorePhoto(photos: PhotoItem[], item: PhotoItem, index: number): PhotoItem[] | null {
  if (photos.some((p) => p.id === item.id) || remainingPhotoSlots(photos) === 0) return null;
  if (sessionBytes(photos) + item.bytes > PHOTO_FILE.maxBytesTotal) return null;
  const next = photos.slice();
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

/** 새로 더 넣을 수 있는 사진 수 */
export function remainingPhotoSlots(photos: PhotoItem[]): number {
  return Math.max(0, LIMITS.photos.max - photos.length);
}

/** 원본 합계(교체 중인 항목 제외 가능). 다시 연 초안의 사진도 포함한다 */
export function sessionBytes(photos: PhotoItem[], exceptId?: string): number {
  return photos.reduce((sum, p) => (p.id === exceptId ? sum : sum + p.bytes), 0);
}

/** 두 탭 충돌 때 복사해 둘 내 글 */
export function textForCopy(f: EditorFields): string {
  const lines = [`받는 사람: ${f.recipientName}`, `보내는 사람: ${f.senderName}`, ""];
  f.photos.forEach((p, i) => {
    if (p.caption) lines.push(`사진 ${i + 1} 설명: ${p.caption}`);
  });
  lines.push("", "전하고 싶은 마음:", f.letter);
  if (f.giftHint) lines.push("", `하나 더 전하는 말: ${f.giftHint}`);
  return lines.join("\n");
}

/**
 * 발행 전에 사진 사용 동의를 받아야 하는지. 첫 발행(공개본 없음)이거나,
 * 지금 초안에 공개본에 없던 사진이 하나라도 있으면 다시 묻는다.
 */
export function needsPhotoConsent(currentAssetIds: string[], publishedAssetIds: string[]): boolean {
  if (publishedAssetIds.length === 0) return true;
  const published = new Set(publishedAssetIds);
  return currentAssetIds.some((id) => !published.has(id));
}
