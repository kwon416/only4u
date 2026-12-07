import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { NewGiftButton } from "./NewGiftButton";
import styles from "./create.module.css";

export const metadata: Metadata = { title: "선물 만들기 · only4u", robots: { index: false } };

type GiftRow = {
  gift_id: string;
  status: string;
  recipient_name: string | null;
  updated_at: string;
  first_published_at: string | null;
  is_expired: boolean;
};

const dateFormat = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", hourCycle: "h23", minute: "2-digit" });

// 작성 중인 선물을 이어 쓰거나 새 선물을 만든다. (발행·삭제를 포함한 "내 선물" 관리는 W5에서 확장한다)
export default async function CreatePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/start");

  const { data, error } = await createAdminClient().rpc("list_gifts", { p_owner: user.id });
  if (error) throw new Error("list_gifts_failed");
  const gifts = ((data ?? []) as GiftRow[]).filter((g) => g.status === "active" && !g.is_expired);
  const canCreate = !user.isAnonymous || gifts.length === 0;

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>크리스마스 선물</h1>

      {gifts.length > 0 && (
        <section aria-labelledby="mine-title">
          <h2 id="mine-title" className={styles.subtitle}>
            만들고 있는 선물
          </h2>
          <ul className={styles.list}>
            {gifts.map((g) => (
              <li key={g.gift_id}>
                <Link className={styles.giftLink} href={`/create/${g.gift_id}`}>
                  <span className={styles.giftName}>{g.recipient_name ? `${g.recipient_name}에게` : "받는 사람 미정"}</span>
                  <span className={styles.muted}>
                    {g.first_published_at ? "발행함 · " : "작성 중 · "}
                    {dateFormat.format(new Date(g.updated_at))} 수정
                  </span>
                  <span className={styles.cta}>이어서 쓰기 →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canCreate ? (
        <NewGiftButton />
      ) : (
        <p className={styles.notice}>로그인 없이는 선물을 하나만 만들 수 있어요. 만든 선물을 이어서 쓰거나, 구글 계정을 연결하면 더 만들 수 있어요.</p>
      )}

      <p className={styles.footer}>
        <Link href="/start">계정 · 로그인 상태</Link>
      </p>
    </main>
  );
}
