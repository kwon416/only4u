// 비공개 사진 버킷과 경로 규칙. DB 함수(create_asset, finish_asset_processing)와 같아야 한다.
export const PHOTO_BUCKET = "photos";

export function displayPath(giftId: string, assetId: string): string {
  return `display/${giftId}/${assetId}.webp`;
}

/**
 * 편집기 사진 목록용 작은 썸네일. 표시용 사진과 같은 선물 폴더에 두어 선물 삭제·만료 정리 때 함께 지워진다.
 * DB에는 기록하지 않고 표시용 경로에서 만든다.
 */
export function thumbnailPath(displayPathValue: string): string {
  return displayPathValue.replace(/\.webp$/, ".thumb.webp");
}
