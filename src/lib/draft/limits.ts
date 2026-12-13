// 글자 수는 사용자 인지 문자(grapheme) 기준. CLAUDE.md의 작성 입력 표와 같아야 한다.
export const LIMITS = {
  name: { min: 1, max: 20 },
  photos: { min: 1, max: 12 },
  caption: { max: 80 },
  letter: { min: 1, max: 2000 },
  giftHint: { max: 200 },
} as const;

// 사진 파일 제한
export const PHOTO_FILE = {
  maxBytesPerFile: 15 * 1024 * 1024,
  maxBytesTotal: 60 * 1024 * 1024,
  maxDecodedPixels: 40_000_000,
  acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;
