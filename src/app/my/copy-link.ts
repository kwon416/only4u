"use server";

import { getCurrentUser } from "@/lib/auth/current-user";
import { isUuid } from "@/lib/http/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { isShareToken } from "@/lib/view/session";

// 목록에는 공유 토큰을 넣지 않는다. 복사 요청마다 소유권과 공개 상태를 다시 확인한다.
export async function getCopyLinkToken(giftId: string): Promise<string | null> {
  if (typeof giftId !== "string" || !isUuid(giftId)) return null;
  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await createAdminClient().rpc("get_share_link", {
    p_owner: user.id,
    p_gift_id: giftId.toLowerCase(),
  });
  if (error) return null;
  const token: unknown = Array.isArray(data) ? data[0]?.share_token : null;
  return isShareToken(token) ? token : null;
}
