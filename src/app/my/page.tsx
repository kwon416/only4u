import { ToastOnMount } from "@/components/toast/Toaster";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { MyGiftList, type MyGift } from "./MyGiftList";
import { myPageEntry } from "./auto-create";
import styles from "./my.module.css";
import { WinterPage } from "@/components/winter/WinterBand";

export const metadata: Metadata = { title: "내 선물 · only4u", robots: { index: false } };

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

// 내 선물: 작성 중·보낸 선물을 이어 쓰거나 링크를 다시 보거나 삭제한다.
export default async function MyGiftsPage({ searchParams }: PageProps<"/my">) {
  const user = await getCurrentUser();
  if (!user) redirect("/start");

  const { saved, new: newParam } = await searchParams;
  const { data, error } = await createAdminClient().rpc("list_gifts", { p_owner: user.id });
  if (error) throw new Error("list_gifts_failed");
  const rows = (data ?? []) as GiftRow[];
  // 소개 화면에서 온 구글 사용자에게 선물이 없으면 바로 작성 화면으로. 만들지 못하면 목록에서 다시 시도할 수 있다.
  const entry = myPageEntry({ newParam, isAnonymous: user.isAnonymous, gifts: rows.map((g) => ({ status: g.status, isExpired: g.is_expired })) });
  if (entry === "create") {
    const created = await createAdminClient().rpc("create_gift", { p_owner: user.id, p_owner_is_anonymous: false });
    if (!created.error && typeof created.data === "string") redirect(`/create/${created.data}`);
  }
  // 목록을 보여 줄 때는 new=1을 지운다. 그래야 삭제 뒤 새로고침이 새 선물을 만들지 않는다.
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
    <WinterPage>
      <main className={styles.main}>
        <h1 className={styles.title}>내 선물</h1>

        {saved === "1" && !user.isAnonymous && (
          <ToastOnMount message="구글 계정에 저장했어요." />
        )}
        {saved === "failed" && (
          <p className={styles.notice} role="alert">
            선물을 구글 계정으로 옮기지 못했어요. 보낸 링크는 그대로 열려요. 고치거나 지워야 하면{" "}
            <Link href="/report">운영 연락처</Link>로 알려 주세요.
          </p>
        )}

        <MyGiftList gifts={gifts} isAnonymous={user.isAnonymous} />

        <p className={styles.footer}>
          <Link href="/start">계정 · 로그인 상태</Link>
        </p>
      </main>
    </WinterPage>
  );
}
