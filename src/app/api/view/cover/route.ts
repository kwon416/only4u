import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorResponse } from "@/lib/http/api";
import { coverFromSnapshot } from "@/lib/view/gift";
import { readViewRequest, VIEW_SERVER_ERROR, VIEW_UNAVAILABLE } from "@/lib/view/server";

// 수신 표지: 받는 사람·보내는 사람 별명만 돌려준다. 사진·편지·힌트는 /api/view/open에서 받는다.
export async function POST(request: NextRequest) {
  const input = await readViewRequest(request);
  if ("response" in input) return input.response;

  const { data, error } = await createAdminClient().rpc("recipient_publication", { p_token: input.token });
  if (error) {
    console.error(`[view_cover] db error code=${error.code ?? "unknown"}`);
    return errorResponse(VIEW_SERVER_ERROR);
  }
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return errorResponse(VIEW_UNAVAILABLE);

  return NextResponse.json({ cover: coverFromSnapshot(row.snapshot ?? {}) });
}
