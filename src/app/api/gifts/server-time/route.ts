import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { errorResponse, ERRORS } from "@/lib/http/api";

// 기기의 시계 설정과 무관하게 발행 예정 시각을 계산할 기준을 준다.
export async function GET() {
  if (!await getCurrentUser()) return errorResponse(ERRORS.unauthenticated);
  return NextResponse.json({ serverNow: Date.now() }, { headers: { "Cache-Control": "private, no-store" } });
}
