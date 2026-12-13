import "server-only";
import { createHash, randomBytes } from "node:crypto";

// 로그인 없이 만든 선물을 구글 계정으로 옮길 때 쓰는 1회용 토큰.
// 원문은 httpOnly 쿠키에만 두고 DB에는 SHA-256 해시만 저장한다. 로그·응답 본문에 남기지 않는다.
export const CLAIM_COOKIE = "only4u-claim";
export const CLAIM_NEXT_COOKIE = "only4u-claim-next";
export const CLAIM_COOKIE_PATH = "/auth/callback";
export const CLAIM_MAX_AGE_SECONDS = 60 * 60;

export function newClaimToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashClaimToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isClaimToken(value: string | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}
