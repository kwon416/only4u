import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse, errorResponse, ERRORS, isSameOrigin, isUuid, readJson } from "@/lib/http/api";
import { parseDraftDocument } from "@/lib/draft/parse";

const MAX_BODY_BYTES = 512 * 1024;

// 초안 조회
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/gifts/[id]/draft">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return errorResponse(ERRORS.notFound);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const { data, error } = await createAdminClient().rpc("get_draft", { p_owner: user.id, p_gift_id: id.toLowerCase() });
  if (error) return dbErrorResponse("get_draft", error);
  const row = Array.isArray(data) ? data[0] : null;
  if (!row) return errorResponse(ERRORS.notFound);

  return NextResponse.json(
    {
      giftId: row.gift_id,
      status: row.status,
      revision: row.revision,
      document: row.document,
      draftExpiresAt: row.draft_expires_at,
      firstPublishedAt: row.first_published_at,
      expiresAt: row.expires_at,
      isExpired: row.is_expired,
    },
    { headers: { ETag: `"${row.revision}"` } },
  );
}

// 초안 저장. If-Match에 마지막으로 받은 revision을 넣는다. 다르면 409와 서버 revision을 돌려준다.
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/gifts/[id]/draft">) {
  if (!isSameOrigin(request)) return errorResponse(ERRORS.forbiddenOrigin);
  const { id } = await ctx.params;
  if (!isUuid(id)) return errorResponse(ERRORS.notFound);
  const user = await getCurrentUser();
  if (!user) return errorResponse(ERRORS.unauthenticated);

  const ifMatch = /^"?(\d+)"?$/.exec(request.headers.get("if-match") ?? "");
  if (!ifMatch) return errorResponse(ERRORS.preconditionRequired);
  const expectedRevision = Number(ifMatch[1]);

  const body = await readJson(request, MAX_BODY_BYTES);
  if (!body.ok) return errorResponse(body.tooLarge ? ERRORS.tooLarge : ERRORS.badRequest);
  const doc = body.value && typeof body.value === "object" ? (body.value as { document?: unknown }).document : undefined;
  const parsed = parseDraftDocument(doc);
  if (!parsed.ok) return errorResponse(ERRORS.badRequest, { path: parsed.path });

  const { data, error } = await createAdminClient().rpc("save_draft", {
    p_owner: user.id,
    p_owner_is_anonymous: user.isAnonymous,
    p_gift_id: id.toLowerCase(),
    p_expected_revision: expectedRevision,
    p_document: parsed.value,
  });
  if (error) return dbErrorResponse("save_draft", error);
  const row = Array.isArray(data) ? data[0] : null;

  return NextResponse.json(
    { revision: row?.revision, draftExpiresAt: row?.draft_expires_at },
    { headers: { ETag: `"${row?.revision}"` } },
  );
}
