import { wrapOrDefault } from "../draft/wrap.ts";
import type { RenderCover, RenderGift } from "../../components/gift-renderer/types.ts";

// 공개본 스냅샷(초안 문서와 같은 구조)을 수신 렌더러 입력으로 바꾼다.
// 사진 주소는 수신 세션 쿠키로 확인하는 서버 프록시 경로다. 저장소 주소를 넘기지 않는다.

type Snapshot = {
  recipientName?: unknown;
  senderName?: unknown;
  photos?: unknown;
  letter?: unknown;
  giftHint?: unknown;
  wrap?: unknown;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function coverFromSnapshot(snapshot: Snapshot): RenderCover {
  return { recipientName: str(snapshot.recipientName), senderName: str(snapshot.senderName), wrap: wrapOrDefault(snapshot.wrap) };
}

export function mediaPath(publicationId: string, assetId: string): string {
  return `/api/view/media/${publicationId}/${assetId}`;
}

export function giftFromSnapshot(
  snapshot: Snapshot,
  publicationId: string,
  sizes: Map<string, { width: number; height: number }>,
): RenderGift {
  const photos = Array.isArray(snapshot.photos) ? snapshot.photos : [];
  return {
    ...coverFromSnapshot(snapshot),
    photos: photos.flatMap((p) => {
      const assetId = str(p?.assetId);
      const size = sizes.get(assetId);
      // 발행 시 모든 사진이 처리 완료였으므로 크기가 없으면 열 수 없는 사진이다. 빼고 보여 준다.
      if (!size) return [];
      return [{ id: str(p?.id) || assetId, src: mediaPath(publicationId, assetId), width: size.width, height: size.height, caption: str(p?.caption) }];
    }),
    letter: str(snapshot.letter),
    giftHint: str(snapshot.giftHint),
  };
}
