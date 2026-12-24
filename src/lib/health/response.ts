import "server-only";
import { NextResponse } from "next/server";
import { failedChecks, type HealthCheck } from "./checks";

export async function healthResponse(where: string, checks: HealthCheck[]) {
  const failed = await failedChecks(checks);
  if (failed.length === 0) return NextResponse.json({ ok: true });
  console.error(`[${where}] failed=${failed.join(",")}`);
  return NextResponse.json({ ok: false, failed }, { status: 503 });
}
