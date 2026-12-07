// 사진을 고른 즉시 브라우저에서 하는 1차 검사. 서버가 실제 내용을 다시 검사하므로 보안 경계가 아니다.
// 목적은 업로드 전에 지원 형식·용량을 바로 안내하는 것이다.
import { PHOTO_FILE } from "../draft/limits.ts";
import type { PhotoFailureCode } from "./messages.ts";

export type AcceptedMime = (typeof PHOTO_FILE.acceptedMimeTypes)[number];

const BY_EXTENSION: Record<string, AcceptedMime> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** 파일 선택 input의 accept 값. iOS는 이 목록에 HEIC가 없으면 JPEG로 바꿔 넘겨 준다. */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

/**
 * @param file 고른 파일의 이름·형식·크기
 * @param otherBytes 이미 입력에 있는 다른 사진들의 원본 크기 합(교체라면 교체되는 사진은 빼고)
 */
export function precheckPhoto(
  file: { name: string; type: string; size: number },
  otherBytes: number,
): { ok: true; mime: AcceptedMime } | { ok: false; code: PhotoFailureCode } {
  const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? "";
  const declared = (PHOTO_FILE.acceptedMimeTypes as readonly string[]).includes(file.type)
    ? (file.type as AcceptedMime)
    : undefined;
  // 형식 정보가 비어 있는 브라우저가 있어 확장자로 보완한다. 둘 다 있으면 형식을 믿고, 서버가 실제 내용을 다시 본다.
  const mime = declared ?? (file.type === "" ? BY_EXTENSION[ext] : undefined);
  if (!mime) return { ok: false, code: "unsupported_type" };
  if (file.size <= 0) return { ok: false, code: "decode_failed" };
  if (file.size > PHOTO_FILE.maxBytesPerFile) return { ok: false, code: "too_large" };
  if (otherBytes + file.size > PHOTO_FILE.maxBytesTotal) return { ok: false, code: "total_too_large" };
  return { ok: true, mime };
}
