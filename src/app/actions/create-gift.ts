"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";

// 새 선물을 만들고 곧바로 작성 화면으로 보낸다.
// 서버 액션의 redirect는 작성 화면 내용을 같은 응답에 실어 보내므로,
// '만들기 요청 → 응답 → 작성 화면 요청' 두 번 오가던 것을 한 번으로 줄인다.
// (서버 액션은 Next가 요청 출처(Origin)를 확인한다.)
export async function createGiftAndOpen(): Promise<{ message: string }> {
  const user = await getCurrentUser();
  if (!user) return { message: "로그인이 풀렸어요. 처음 화면에서 다시 시작해 주세요." };

  const { data, error } = await createAdminClient().rpc("create_gift", {
    p_owner: user.id,
    p_owner_is_anonymous: user.isAnonymous,
  });
  // 비로그인은 선물 하나만: 이미 만든 선물을 내 선물에서 이어 쓴다.
  if (error?.code === "O4429" && error.message === "anonymous_gift_limit") redirect("/my");
  if (error || typeof data !== "string") {
    // 로그에는 오류 코드만 남긴다(내용·ID 금지).
    console.error(`[create_gift] db error code=${error?.code ?? "unknown"}`);
    return { message: "선물을 만들지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  redirect(`/create/${data}`);
}
