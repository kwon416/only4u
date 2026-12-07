import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { MyGiftList, type MyGift } from "./MyGiftList";
import { NewGiftButton } from "./NewGiftButton";
import styles from "./my.module.css";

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
export default async function MyGiftsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/start");

  const { data, error } = await createAdminClient().rpc("list_gifts", { p_owner: user.id });
  if (error) throw new Error("list_gifts_failed");
  const rows = (data ?? []) as GiftRow[];
  const gifts: MyGift[] = rows.map((g) => ({
    giftId: g.gift_id,
    status: g.status === "suspended" ? "suspended" : g.is_expired ? "expired" : g.first_published_at ? "published" : "draft",
    recipientName: g.recipient_name,
    updatedAt: g.updated_at,
    draftExpiresAt: g.draft_expires_at,
    expiresAt: g.expires_at,
    hasUnpublishedChanges: g.published_revision != null && g.published_revision !== g.draft_revision,
  }));
  // 비로그인 제작자는 만료되지 않은 선물 1개만 가질 수 있다(서버 create_gift와 같은 규칙).
  const canCreate = !user.isAnonymous || rows.every((g) => g.is_expired);

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>내 선물</h1>

      {canCreate ? (
        <NewGiftButton />
      ) : (
        <p className={styles.notice}>
          로그인 없이는 선물을 하나만 만들 수 있어요. 만든 선물을 이어서 쓰거나, <Link href="/start">구글 계정을 연결</Link>하면 더 만들 수
          있어요.
        </p>
      )}

      <MyGiftList gifts={gifts} isAnonymous={user.isAnonymous} />

      <p className={styles.footer}>
        <Link href="/start">계정 · 로그인 상태</Link>
      </p>
    </main>
  );
}
