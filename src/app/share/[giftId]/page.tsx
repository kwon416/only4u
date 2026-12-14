import { ToastOnMount } from "@/components/toast/Toaster";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/http/api";
import { ShareActions } from "./ShareActions";
import styles from "@/app/my/my.module.css";
import { Celebrate, WinterPage } from "@/components/winter/WinterBand";
import { headers } from "next/headers";
import { SaveWithGoogle } from "@/components/auth/SaveWithGoogle";
import { detectInAppBrowser } from "@/lib/auth/in-app-browser";

// 로그인 없이 만든 공개본은 최초 발행 후 7일, 구글로 저장하면 30일까지 열린다.
const SAVED_EXTRA_MS = (30 - 7) * 24 * 60 * 60 * 1000;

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

  const query = await searchParams;
  const justPublished = query.published === "1";
  const justUpdated = query.published === "updated";
  const justSaved = query.saved === "1" && !user.isAnonymous;
  const inApp = user.isAnonymous ? detectInAppBrowser((await headers()).get("user-agent")) : null;
  const expiresAt = new Date(row.expires_at);
  const changed = row.draft_revision !== row.published_revision;

  return (
    <WinterPage>
      <main className={styles.main}>
        <h1 className={justPublished ? `${styles.title} ${styles.celebrate}` : styles.title}>
          {justPublished && <Celebrate />}
          {justPublished ? "선물이 완성됐어요" : justUpdated ? "수정 내용을 반영했어요" : "선물 링크"}
        </h1>
        <p>{justUpdated ? "받는 사람은 같은 링크에서 수정 내용을 볼 수 있어요." : "받는 사람은 로그인 없이 선물을 열 수 있어요."}</p>

        <ShareActions token={row.share_token} />

        {justSaved && (
          <ToastOnMount message="구글 계정에 저장했어요." />
        )}

        {user.isAnonymous ? (
          <section className={styles.shareNotice} aria-labelledby="save-title">
            <p id="save-title" suppressHydrationWarning>
              <strong>{dateFormat.format(expiresAt)}</strong>까지 열 수 있어요.
            </p>
            {inApp ? (
              <p>구글로 저장하면 30일 동안 열려요. 앱 안 브라우저에서는 구글 로그인이 안 돼요.</p>
            ) : (
              <>
                <p suppressHydrationWarning>
                  구글로 저장하면 {dateFormat.format(new Date(expiresAt.getTime() + SAVED_EXTRA_MS))}까지 열리고, 다른 기기에서도 고칠 수 있어요.
                </p>
                <SaveWithGoogle
                  next={`/share/${giftId.toLowerCase()}`}
                  buttonClassName={styles.secondaryButton}
                  errorClassName={styles.error}
                />
              </>
            )}
            <p>링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
          </section>
        ) : (
          <div className={styles.shareNotice}>
            <p suppressHydrationWarning>
              <strong>{dateFormat.format(expiresAt)}</strong>까지 열리고 그 뒤 자동으로 지워져요.
            </p>
            <p>링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
          </div>
        )}

        {changed && (
          <p className={styles.help}>
            고친 내용은 다시 발행해야 보여요.
          </p>
        )}

        <div className={styles.shareLinks}>
          <Link href={`/create/${giftId.toLowerCase()}`}>
            {changed ? "고친 내용 확인하고 다시 발행하기" : "선물 수정하기"}
          </Link>
          <Link href="/my">
            내 선물
          </Link>
        </div>
      </main>
    </WinterPage>
  );
}
