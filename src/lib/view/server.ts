import "server-only";
import type { NextRequest } from "next/server";
import { errorResponse, ERRORS, isSameOrigin, readJson } from "@/lib/http/api";
import { allowByIp } from "@/lib/http/rate-limit";
import { isShareToken } from "./session";

// 수신 API 공통. 링크가 잘못됐든 삭제·만료·중지됐든 같은 안내를 준다(이유를 구분해 알려 주지 않는다).
export const VIEW_UNAVAILABLE = {
  status: 404,
  code: "unavailable",
  message: "이 링크로는 선물을 열 수 없어요. 링크가 정확한지 보낸 사람에게 확인해 주세요.",
  retryable: false,
};

const VIEW_RATE_LIMITED = {
  status: 429,
  code: "rate_limited",
  message: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
  retryable: true,
};

export const VIEW_SERVER_ERROR = {
  status: 500,
  code: "server_error",
  message: "선물을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
  retryable: true,
};

// 휴대폰 통신망은 여러 사람이 같은 IP를 쓰므로 넉넉하게 둔다. 비밀값은 256비트라 추측 공격 방어가 목적이 아니다.
const VIEW_REQUESTS_PER_IP_PER_HOUR = 600;

export function viewSecret(): string {
  return process.env.SUPABASE_SECRET_KEY ?? "";
}

/** 본문 { token }을 읽고 출처·형식·요청 제한을 확인한다. 실패하면 응답을, 성공하면 token을 돌려준다. */
export async function readViewRequest(request: NextRequest): Promise<{ token: string } | { response: Response }> {
  if (!isSameOrigin(request)) return { response: errorResponse(ERRORS.forbiddenOrigin) };
  const body = await readJson(request, 1024);
  const token = body.ok ? (body.value as { token?: unknown } | null)?.token : undefined;
  if (!isShareToken(token)) return { response: errorResponse(VIEW_UNAVAILABLE) };
  if (!(await allowByIp(request, "view", VIEW_REQUESTS_PER_IP_PER_HOUR, 3600))) return { response: errorResponse(VIEW_RATE_LIMITED) };
  return { token };
}
