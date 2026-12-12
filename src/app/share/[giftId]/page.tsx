import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/http/api";
import { ShareActions } from "./ShareActions";
import styles from "@/app/my/my.module.css";
import { Celebrate, WinterPage } from "@/components/winter/WinterBand";

export const metadata: Metadata = { title: "선물 링크 · only4u", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
});

type ShareRow = {
  share_token: string;
  expires_at: string;
  published_at: string;
  published_revision: number;
  draft_revision: number;
};

// 공유 화면. 소유자에게만 링크를 보여 준다. 발행되지 않았거나 지금 열 수 없는 선물이면 링크를 보여 주지 않는다.
export default async function SharePage({ params, searchParams }: PageProps<"/share/[giftId]">) {
  const { giftId } = await params;
  if (!isUuid(giftId)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/start");

  const { data, error } = await createAdminClient().rpc("get_share_link", { p_owner: user.id, p_gift_id: giftId.toLowerCase() });
  if (error) throw new Error("share_link_failed");
  const row = (Array.isArray(data) ? data[0] : null) as ShareRow | null;

  if (!row) {
    return (
      <WinterPage>
        <main className={styles.main}>
          <h1 className={styles.title}>보여 줄 링크가 없어요</h1>
          <p>아직 발행하지 않았거나, 보관 기간이 끝났거나, 지금은 열 수 없는 선물이에요.</p>
          <p>
            <Link href="/my">내 선물로 가기</Link>
          </p>
        </main>
      </WinterPage>
    );
  }

  const justPublished = (await searchParams).published === "1";
  const changed = row.draft_revision !== row.published_revision;

  return (
    <WinterPage>
      <main className={styles.main}>
        <h1 className={justPublished ? `${styles.title} ${styles.celebrate}` : styles.title}>
          {justPublished && <Celebrate />}
          {justPublished ? "선물을 발행했어요" : "선물 링크"}
        </h1>
        <p>아래 링크를 받는 사람에게 직접 보내 주세요. 받는 사람은 로그인이나 앱 설치 없이 열 수 있어요.</p>

        <ShareActions token={row.share_token} />

        <div className={styles.notice}>
          <p suppressHydrationWarning>
            <strong>{dateFormat.format(new Date(row.expires_at))}</strong>까지 열 수 있어요. 그 뒤에는 사진과 글이 자동으로 지워져요.
          </p>
          <p>링크를 아는 사람은 누구나 열 수 있어요. 링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
          {user.isAnonymous && <p>로그인 없이 만든 선물은 이 브라우저에서만 고치거나 지울 수 있어요.</p>}
        </div>

        {changed && (
          <p className={styles.help}>
            발행한 뒤 고친 내용이 있어요. 다시 발행해야 받는 사람에게 보여요.
          </p>
        )}

        <div className={styles.stack}>
          <Link className={styles.secondaryButton} href={`/create/${giftId.toLowerCase()}`}>
            {changed ? "고친 내용 확인하고 다시 발행하기" : "선물 고치기"}
          </Link>
          <Link className={styles.secondaryButton} href="/my">
            내 선물로 가기
          </Link>
        </div>
      </main>
    </WinterPage>
  );
}
