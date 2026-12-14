import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { detectInAppBrowser, kakaoOpenExternalUrl } from "@/lib/auth/in-app-browser";
import { AnonymousStart, GoogleSignIn, SignOut } from "./StartActions";
import { SaveWithGoogle } from "@/components/auth/SaveWithGoogle";
import styles from "./start.module.css";
import { WinterPage } from "@/components/winter/WinterBand";

export const metadata: Metadata = { title: "시작하기 · only4u", robots: { index: false } };

export default async function StartPage() {
  const user = await getCurrentUser();
  const h = await headers();
  const inApp = detectInAppBrowser(h.get("user-agent"));
  const host = h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const selfUrl = `${proto}://${host}/start`;

  return (
    <WinterPage>
      <main className={styles.main}>
        <h1 className={styles.title}>
          {user ? (user.isAnonymous ? "선물 보관과 관리" : "내 계정") : "선물 시작하기"}
        </h1>

        {user && (
          <p>
            <Link className={user.isAnonymous ? styles.secondaryButton : styles.primaryButton} href="/my">
              내 선물
            </Link>
          </p>
        )}

        {user && !user.isAnonymous && (
          <section className={styles.card} aria-labelledby="status-google">
            <h2 id="status-google" className={styles.cardTitle}>구글 계정으로 로그인되어 있어요</h2>
            {user.email && <p className={styles.muted}>{user.email}</p>}
            <SignOut isAnonymous={false} />
          </section>
        )}

        {user && user.isAnonymous && (
          <section className={styles.card} aria-labelledby="status-anon">
            <h2 id="status-anon" className={styles.cardTitle}>로그인 없이 시작한 상태예요</h2>
            <ul className={styles.notes}>
              <li>7일 동안 보관돼요. 구글로 저장하면 30일로 늘어나요.</li>
              <li>이 브라우저에서만 고칠 수 있어요. 브라우저 기록을 지우면 관리할 수 없어요.</li>
            </ul>
            {inApp ? (
              <p className={styles.muted}>구글 저장은 기본 브라우저에서 할 수 있어요.</p>
            ) : (
              <SaveWithGoogle next="/my" buttonClassName={styles.primaryButton} errorClassName={styles.error} />
            )}
            <SignOut isAnonymous />
          </section>
        )}

        {!user && (
          <>
            <section className={styles.card} aria-labelledby="opt-google">
              <h2 id="opt-google" className={styles.cardTitle}>구글 계정으로</h2>
              <p className={styles.cardText}>보관 30일 · 다른 기기에서도 관리</p>
              {inApp ? (
                <div className={styles.notice} role="note">
                  <p>앱 안 브라우저에서는 구글 로그인이 안 돼요. 기본 브라우저로 열어 주세요.</p>
                  {inApp === "kakaotalk" ? (
                    <a className={styles.secondaryButton} href={kakaoOpenExternalUrl(selfUrl)}>
                      기본 브라우저로 열기
                    </a>
                  ) : (
                    <p className={styles.muted}>화면 오른쪽 위 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.</p>
                  )}
                </div>
              ) : (
                <GoogleSignIn />
              )}
            </section>

            <section className={styles.card} aria-labelledby="opt-anon">
              <h2 id="opt-anon" className={styles.cardTitle}>로그인 없이</h2>
              <p className={styles.cardText}>보관 7일 · 이 브라우저에서만 관리</p>
              <AnonymousStart />
            </section>
          </>
        )}

      </main>
    </WinterPage>
  );
}
