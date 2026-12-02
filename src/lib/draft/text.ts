const segmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });

// 저장·검증 전에 NFC로 정규화한다(맥에서 들어오는 분리형 한글 포함).
export function normalizeText(value: string): string {
  return value.normalize("NFC");
}

// 사용자 인지 문자 수. 이모지 조합·한글 음절을 한 글자로 센다.
export function graphemeLength(value: string): number {
  return Array.from(segmenter.segment(normalizeText(value))).length;
}

// 공백(전각 공백·줄바꿈 포함)만 있는 입력은 빈 값으로 본다.
export function isBlank(value: string): boolean {
  return normalizeText(value).trim().length === 0;
}
