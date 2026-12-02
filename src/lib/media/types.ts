// 서버 사진 처리 모듈의 입력·출력 계약.
// 이 파일은 Claude(통합 담당)가 관리한다. 바꿔야 하면 먼저 합의한다.

export type ProcessPhotoOptions = {
  /** 디코딩 후 최대 픽셀 수. 기본 40,000,000 */
  maxPixels?: number;
  /** 처리 제한 시간(ms). 기본 30,000 */
  timeoutMs?: number;
  /** 결과 이미지의 긴 변 최대 길이(px). 기본 1600 */
  maxEdge?: number;
};

export type ProcessPhotoFailureCode =
  | "unsupported_type" // 실제 파일 시그니처가 JPEG·PNG·WebP가 아님(HEIC·GIF·SVG·PDF 등)
  | "too_large" // 15MB 초과
  | "too_many_pixels" // 디코딩 후 픽셀 수 초과
  | "decode_failed" // 손상·잘린 파일
  | "timeout"; // 처리 제한 시간 초과

export type ProcessPhotoResult =
  | {
      ok: true;
      /** EXIF·GPS 등 메타데이터가 제거되고 방향이 보정된 WebP */
      data: Buffer;
      mime: "image/webp";
      width: number;
      height: number;
      /** 감지한 원본 형식 */
      sourceMime: "image/jpeg" | "image/png" | "image/webp";
    }
  | { ok: false; code: ProcessPhotoFailureCode };

export type ProcessPhoto = (input: Buffer, options?: ProcessPhotoOptions) => Promise<ProcessPhotoResult>;
