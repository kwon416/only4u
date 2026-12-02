// supabase/migrations의 함수가 내는 SQLSTATE를 HTTP 상태와 한국어 안내로 바꾼다.
// 사용자에게는 원인과 다음 행동만 알리고, 내부 세부(쿼리·ID·토큰)는 노출하지 않는다.
export type DbErrorInfo = { status: number; code: string; message: string; retryable: boolean };

const TABLE: Record<string, DbErrorInfo> = {
  O4401: { status: 401, code: "unauthenticated", message: "다시 시작해 주세요. 로그인 정보가 없어요.", retryable: false },
  O4403: { status: 403, code: "suspended", message: "운영 정책에 따라 이 선물은 지금 수정할 수 없어요.", retryable: false },
  O4404: { status: 404, code: "not_found", message: "선물을 찾을 수 없어요. 내 선물 목록에서 다시 열어 주세요.", retryable: false },
  O4409: { status: 409, code: "conflict", message: "다른 곳에서 먼저 저장된 내용이 있어요. 서버 버전을 불러오거나 내 글을 복사해 두세요.", retryable: false },
  O4410: { status: 410, code: "expired", message: "보관 기간이 끝난 선물이에요. 새 선물을 만들어 주세요.", retryable: false },
  O4413: { status: 413, code: "too_large", message: "파일이나 글이 너무 커요. 크기를 줄여 다시 시도해 주세요.", retryable: false },
  O4422: { status: 422, code: "invalid", message: "입력한 내용을 다시 확인해 주세요.", retryable: false },
  O4429: { status: 429, code: "limit", message: "지금은 더 만들거나 올릴 수 없어요. 잠시 후 다시 시도해 주세요.", retryable: true },
};

const UNKNOWN: DbErrorInfo = {
  status: 500,
  code: "server_error",
  message: "잠시 문제가 생겼어요. 입력한 내용은 그대로 있으니 다시 시도해 주세요.",
  retryable: true,
};

export function mapDbError(error: { code?: string } | null | undefined): DbErrorInfo {
  return (error?.code && TABLE[error.code]) || UNKNOWN;
}
