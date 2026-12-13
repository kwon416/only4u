// 공개본 사진 ID 조회 결과. 실패하면(예: 마이그레이션 전 DB) 빈 목록으로 두어 사진 이용 동의를 다시 묻는다.
export function publishedIdsOrEmpty(result: { data: unknown; error: unknown }): string[] {
  if (result.error || !Array.isArray(result.data)) return [];
  return result.data.filter((id): id is string => typeof id === "string");
}
