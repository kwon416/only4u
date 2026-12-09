// 사진 선택·업로드·처리 실패 안내. 브라우저와 서버가 함께 쓴다.
// next: 사용자가 할 수 있는 다음 행동
//   retry    같은 파일로 다시 시도(파일이 메모리에 있을 때)
//   reselect 다른 사진을 골라야 함
export type PhotoFailureCode =
  | "unsupported_type"
  | "too_large"
  | "total_too_large"
  | "too_many_pixels"
  | "decode_failed"
  | "timeout"
  | "upload_missing"
  | "upload_failed"
  | "rate_limited"
  | "storage_full"
  | "server_error";

export type PhotoFailure = { code: PhotoFailureCode; message: string; next: "retry" | "reselect" };

const TABLE: Record<PhotoFailureCode, Omit<PhotoFailure, "code">> = {
  unsupported_type: {
    message: "JPG·PNG·WebP 사진만 올릴 수 있어요. HEIC·GIF·영상은 아직 지원하지 않아요. 다른 사진을 골라 주세요.",
    next: "reselect",
  },
  too_large: { message: "사진 한 장은 15MB까지 올릴 수 있어요. 더 작은 사진을 골라 주세요.", next: "reselect" },
  total_too_large: {
    message: "사진은 모두 합쳐 60MB까지 올릴 수 있어요. 다른 사진을 빼거나 더 작은 사진을 골라 주세요.",
    next: "reselect",
  },
  too_many_pixels: { message: "사진 해상도가 너무 커요(4천만 화소 이하). 다른 사진을 골라 주세요.", next: "reselect" },
  decode_failed: { message: "사진 파일을 읽을 수 없어요. 손상된 파일일 수 있어요. 다른 사진을 골라 주세요.", next: "reselect" },
  timeout: { message: "사진 처리 시간이 너무 오래 걸렸어요. 다시 시도하거나 다른 사진을 골라 주세요.", next: "retry" },
  upload_missing: { message: "사진이 끝까지 올라가지 않았어요. 다시 시도해 주세요.", next: "retry" },
  upload_failed: { message: "사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.", next: "retry" },
  rate_limited: { message: "짧은 시간에 사진을 너무 많이 올렸어요. 잠시 후 다시 시도해 주세요.", next: "retry" },
  storage_full: {
    message: "지금은 새 사진을 올릴 수 없어요. 서비스 저장 공간이 가득 찼어요. 작성한 글과 이미 올린 사진은 그대로 있어요.",
    next: "reselect",
  },
  server_error: { message: "사진을 처리하는 중 문제가 생겼어요. 다시 시도해 주세요.", next: "retry" },
};

export function photoFailure(code: PhotoFailureCode): PhotoFailure {
  return { code, ...TABLE[code] };
}

export function isPhotoFailureCode(value: unknown): value is PhotoFailureCode {
  return typeof value === "string" && Object.hasOwn(TABLE, value);
}
