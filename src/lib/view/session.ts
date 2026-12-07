import { createHmac, timingSafeEqual } from "node:crypto";

// 수신 세션 쿠키. 선물을 연 브라우저가 그 공개본의 사진을 받을 수 있게 한다.
// - 쿠키 이름·경로를 공개본마다 나눠(경로 /api/view/media/<공개본 ID>) 여러 선물을 열어도 서로 덮어쓰지 않는다.
// - 값에는 공유 비밀값과 만료 시각을 넣고 서버 비밀 키로 서명한다. HttpOnly라 페이지 스크립트가 읽을 수 없다.
// - 서명이 맞아도 매 요청 DB가 삭제·만료·중지·교체 후 1시간을 다시 확인한다.

export const VIEW_SESSION_SECONDS = 60 * 60;

const SHARE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** publish_gift가 만드는 공유 비밀값 형식(32바이트 base64url) */
export function isShareToken(value: unknown): value is string {
  return typeof value === "string" && SHARE_TOKEN.test(value);
}

export function viewCookieName(publicationId: string): string {
  return `o4u_v_${publicationId}`;
}

export function viewCookiePath(publicationId: string): string {
  return `/api/view/media/${publicationId}`;
}

function sign(secret: string, publicationId: string, payload: string): string {
  return createHmac("sha256", secret).update(`only4u-view:${publicationId}:${payload}`).digest("base64url");
}

export function createViewSession(secret: string, publicationId: string, token: string, nowMs: number): string {
  const payload = Buffer.from(JSON.stringify({ t: token, e: Math.floor(nowMs / 1000) + VIEW_SESSION_SECONDS })).toString("base64url");
  return `${payload}.${sign(secret, publicationId, payload)}`;
}

/** 서명·만료·형식이 맞으면 공유 비밀값을 돌려준다. */
export function readViewSession(secret: string, publicationId: string, value: string | undefined, nowMs: number): string | null {
  if (!secret || !value || !UUID.test(publicationId)) return null;
  const dot = value.indexOf(".");
  if (dot <= 0) return null;
  const payload = value.slice(0, dot);
  const given = Buffer.from(value.slice(dot + 1));
  const expected = Buffer.from(sign(secret, publicationId, payload));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data?.e !== "number" || data.e * 1000 <= nowMs || !isShareToken(data.t)) return null;
    return data.t;
  } catch {
    return null;
  }
}
