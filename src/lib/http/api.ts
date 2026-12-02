import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { mapDbError, type DbErrorInfo } from "@/lib/db/errors";

// API 공통 응답 형식: { code, message, retryable, ...extra }. 내부 세부(쿼리·ID·토큰)는 넣지 않는다.
export function errorResponse(info: DbErrorInfo, extra?: Record<string, unknown>) {
  return NextResponse.json({ code: info.code, message: info.message, retryable: info.retryable, ...extra }, { status: info.status });
}

export const ERRORS = {
  unauthenticated: { status: 401, code: "unauthenticated", message: "먼저 시작하기 화면에서 로그인하거나 로그인 없이 시작해 주세요.", retryable: false },
  forbiddenOrigin: { status: 403, code: "forbidden", message: "허용되지 않은 요청이에요. 페이지를 새로고침한 뒤 다시 시도해 주세요.", retryable: false },
  notFound: { status: 404, code: "not_found", message: "선물을 찾을 수 없어요. 내 선물 목록에서 다시 열어 주세요.", retryable: false },
  badRequest: { status: 400, code: "bad_request", message: "요청 형식이 올바르지 않아요. 페이지를 새로고침해 주세요.", retryable: false },
  tooLarge: { status: 413, code: "too_large", message: "글이 너무 길어요. 편지 길이를 줄여 주세요.", retryable: false },
  preconditionRequired: { status: 428, code: "revision_required", message: "저장 기준 버전이 없어요. 페이지를 새로고침해 주세요.", retryable: false },
} satisfies Record<string, DbErrorInfo>;

// 상태를 바꾸는 요청은 같은 사이트에서 온 것만 받는다(CSRF 방지).
export function isSameOrigin(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  return origin !== null && origin === request.nextUrl.origin;
}

// 본문을 크기 제한과 함께 JSON으로 읽는다.
export async function readJson(request: NextRequest, maxBytes: number): Promise<{ ok: true; value: unknown } | { ok: false; tooLarge: boolean }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return { ok: false, tooLarge: true };
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) return { ok: false, tooLarge: true };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, tooLarge: false };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID.test(value);
}

// 데이터베이스 오류를 응답으로 바꾼다. 로그에는 오류 코드만 남긴다(내용·ID 금지).
const ANONYMOUS_GIFT_LIMIT: DbErrorInfo = {
  status: 429,
  code: "anonymous_gift_limit",
  message: "로그인 없이는 선물을 하나만 만들 수 있어요. 만든 선물을 이어서 쓰거나, 구글로 로그인하면 더 만들 수 있어요.",
  retryable: false,
};

export function dbErrorResponse(where: string, error: { code?: string; details?: string; message?: string } | null) {
  if (error?.code === "O4429" && error.message === "anonymous_gift_limit") return errorResponse(ANONYMOUS_GIFT_LIMIT);
  const info = mapDbError(error);
  if (info.status >= 500) console.error(`[${where}] db error code=${error?.code ?? "unknown"}`);
  if (info.code === "conflict") {
    const match = /current_revision=(\d+)/.exec(error?.details ?? "");
    return errorResponse(info, match ? { currentRevision: Number(match[1]) } : undefined);
  }
  return errorResponse(info);
}
