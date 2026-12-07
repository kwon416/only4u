import "server-only";
import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// IP 기준 요청 제한. DB에는 IP 원문이 아니라 서버 비밀 키로 만든 HMAC만 남긴다(하루 뒤 정리).
// Vercel은 x-real-ip / x-forwarded-for를 직접 채우므로 클라이언트가 바꿀 수 없다.
function clientIp(request: NextRequest): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "local";
}

function ipKey(scope: string, ip: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY ?? "";
  const digest = createHmac("sha256", secret).update(`only4u-rate-limit:${ip}`).digest("base64url");
  return `${scope}:${digest}`;
}

/** 제한을 넘으면 false. DB 오류는 요청을 막지 않고 통과시킨다(제한 기록 실패로 서비스가 멈추지 않게). */
export async function allowByIp(request: NextRequest, scope: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { error } = await createAdminClient().rpc("hit_request_limit", {
    p_key: ipKey(scope, clientIp(request)),
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (!error) return true;
  if (error.code === "O4429") return false;
  console.error(`[rate_limit] db error code=${error.code ?? "unknown"}`);
  return true;
}
