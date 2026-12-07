import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse, errorResponse, ERRORS, isSameOrigin } from "@/lib/http/api";

// 내 선물 목록
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const { data, error } = await createAdminClient().rpc("list_gifts", { p_owner: user.id });
  if (error) return dbErrorResponse("list_gifts", error);

  return NextResponse.json({
    gifts: (data ?? []).map((g: Record<string, unknown>) => ({
      giftId: g.gift_id,
      status: g.status,
      recipientName: g.recipient_name,
      revision: g.draft_revision,
      updatedAt: g.updated_at,
      draftExpiresAt: g.draft_expires_at,
      firstPublishedAt: g.first_published_at,
      expiresAt: g.expires_at,
      isExpired: g.is_expired,
      publishedRevision: g.published_revision,
    })),
  });
}

// 새 선물(빈 초안) 만들기
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return errorResponse(ERRORS.forbiddenOrigin);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const { data, error } = await createAdminClient().rpc("create_gift", {
    p_owner: user.id,
    p_owner_is_anonymous: user.isAnonymous,
  });
  if (error) return dbErrorResponse("create_gift", error);

  return NextResponse.json({ giftId: data }, { status: 201 });
}
