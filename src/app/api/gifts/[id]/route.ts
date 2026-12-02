import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse, errorResponse, ERRORS, isSameOrigin, isUuid } from "@/lib/http/api";

// 선물 삭제: 즉시 링크·사진 접근 차단, 파일 정리는 정리 작업이 맡는다. 반복 요청해도 안전하다.
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/gifts/[id]">) {
  if (!isSameOrigin(request)) return errorResponse(ERRORS.forbiddenOrigin);
  const { id } = await ctx.params;
  if (!isUuid(id)) return errorResponse(ERRORS.notFound);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const { error } = await createAdminClient().rpc("delete_gift", { p_owner: user.id, p_gift_id: id.toLowerCase() });
  if (error) return dbErrorResponse("delete_gift", error);

  return new NextResponse(null, { status: 204 });
}
