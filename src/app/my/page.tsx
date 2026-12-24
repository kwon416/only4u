import { ToastOnMount } from "@/components/toast/Toaster";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { MyGiftList, type MyGift } from "./MyGiftList";
import { myPageEntry } from "./auto-create";
import styles from "./my.module.css";
import { PostPage } from "@/components/post/PostPage";

export const metadata: Metadata = { title: "내 카드 · only4u", robots: { index: false } };

type GiftRow = {
  gift_id: string;
  status: string;
  recipient_name: string | null;
  draft_revision: number;
  updated_at: string;
  draft_expires_at: string;
  first_published_at: string | null;
  expires_at: string | null;
  is_expired: boolean;
  published_revision: number | null;
};

// 내 카드: 작성 중·보낸 선물을 이어 쓰거나 링크를 다시 보거나 삭제한다.
export default async function MyGiftsPage({ searchParams }: PageProps<"/my">) {
  const user = await getCurrentUser();
  if (!user) redirect("/start");

  const { saved, new: newParam } = await searchParams;
  const { data, error } = await createAdminClient().rpc("list_gifts", { p_owner: user.id });
  if (error) throw new Error("list_gifts_failed");
  const rows = (data ?? []) as GiftRow[];
  // 이 화면(GET)은 선물을 만들지 않는다. 예전 주소의 new=1은 지운다.
  const entry = myPageEntry({ newParam });
  if (entry !== "list") redirect(saved ? `/my?saved=${encodeURIComponent(String(saved))}` : "/my");
  const gifts: MyGift[] = rows.map((g) => ({
    giftId: g.gift_id,
    status: g.status === "suspended" ? "suspended" : g.is_expired ? "expired" : g.first_published_at ? "published" : "draft",
    recipientName: g.recipient_name,
    isExpired: g.is_expired,
    updatedAt: g.updated_at,
    draftExpiresAt: g.draft_expires_at,
    expiresAt: g.expires_at,
    hasUnpublishedChanges: g.published_revision != null && g.published_revision !== g.draft_revision,
  }));

  return (
    <PostPage label="보내는 편지">
      <main className={styles.main}>
        <h1 className={styles.title}>내 카드</h1>

        {saved === "1" && !user.isAnonymous && (
          <ToastOnMount message="구글 계정에 저장했어요." />
        )}
        {saved === "failed" && (
          <p className={styles.notice} role="alert">
            카드를 구글 계정으로 옮기지 못했어요. 보낸 링크는 그대로 열려요. 수정·삭제는{" "}
            <Link href="/report">운영 연락처</Link>로 알려 주세요.
          </p>
        )}

        <MyGiftList gifts={gifts} isAnonymous={user.isAnonymous} />

        <p className={styles.footer}>
          <Link href="/start">계정 · 로그인 상태</Link>
        </p>
      </main>
    </PostPage>
  );
}
