// 비공개 사진 버킷과 경로 규칙. DB 함수(create_asset, finish_asset_processing)와 같아야 한다.
export const PHOTO_BUCKET = "photos";

export function displayPath(giftId: string, assetId: string): string {
  return `display/${giftId}/${assetId}.webp`;
}
