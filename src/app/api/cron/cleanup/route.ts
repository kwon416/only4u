import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseCleanupPorts } from "@/lib/cleanup/adapter";
import { runCleanup } from "@/lib/cleanup/run";

// 정리 작업: 매일 03:00·15:00 KST 두 번(vercel.json의 crons, Hobby는 작업당 하루 1회라 두 개로 나눔. 실행 시각이 그 시간대 안에서 흔들려도 24시간 안에 정리). Vercel은 CRON_SECRET이 설정돼 있으면 Authorization: Bearer <값>을 보낸다.
// 삭제·만료의 즉시 차단은 요청마다 DB가 하므로, 여기서는 남은 행·파일을 지운다. 결과에는 개수만 남긴다.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const TIME_BUDGET_MS = 45_000;
const BATCH = 200;
const ANONYMOUS_IDLE_MS = 7 * 24 * 60 * 60 * 1000;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ code: "forbidden" }, { status: 401 });

  const started = Date.now();
  const report = await runCleanup(supabaseCleanupPorts(), {
    deadline: started + TIME_BUDGET_MS,
    batch: BATCH,
    anonymousIdleMs: ANONYMOUS_IDLE_MS,
  });
  const summary = { ...report, ms: Date.now() - started };
  console.log(`[cleanup] ${JSON.stringify(summary)}`);
  return NextResponse.json(summary, { status: report.errors.length > 0 ? 500 : 200 });
}
