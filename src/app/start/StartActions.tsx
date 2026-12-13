"use client";

import { useEffect, useState } from "react";
import styles from "./start.module.css";

// Supabase 브라우저 라이브러리(약 70KB, gzip)는 첫 화면에 필요 없다.
// 화면이 뜬 뒤 한가할 때 미리 받아 두고, 버튼을 누르면 그것을 쓴다.
let supabaseModule: Promise<typeof import("@/lib/supabase/client")> | null = null;
async function createClient() {
  supabaseModule ??= import("@/lib/supabase/client");
  try {
    return (await supabaseModule).createClient();
  } catch (error) {
    // 받기에 실패했으면 다음 누름에서 다시 받는다.
    supabaseModule = null;
    throw error;
  }
}

function useAction() {
  useEffect(() => {
    const warm = () => { supabaseModule ??= import("@/lib/supabase/client"); supabaseModule.catch(() => { supabaseModule = null; }); };
    // 일부 iOS Safari에는 requestIdleCallback이 없다.
    if (typeof window.requestIdleCallback !== "function") {
      const timer = window.setTimeout(warm, 300);
      return () => window.clearTimeout(timer);
    }
    const idle = window.requestIdleCallback(warm, { timeout: 2000 });
    return () => window.cancelIdleCallback(idle);
  }, []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function run(fn: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const failure = await fn();
      if (failure) setMessage(failure);
    } catch {
      setMessage("연결에 문제가 생겼어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, run };
}

function ErrorText({ message }: { message: string | null }) {
  return message ? (
    <p className={styles.error} role="alert">
      {message}
    </p>
  ) : null;
}

const callbackUrl = () => `${window.location.origin}/auth/callback`;

function markGoogleLink(linking: boolean) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  // 기존에 허용된 콜백 주소를 그대로 사용하면서 계정 연결의 복귀 경로를 전달한다.
  document.cookie = `only4u-google-link=1; Path=/auth/callback; SameSite=Lax; Max-Age=${linking ? 3600 : 0}${secure}`;
}

export function GoogleSignIn() {
  const { busy, message, run } = useAction();
  return (
    <>
      <button
        type="button"
        className={styles.primaryButton}
        disabled={busy}
        onClick={() =>
          run(async () => {
            markGoogleLink(false);
            const { error } = await (await createClient()).auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: callbackUrl() },
            });
            return error ? "구글 로그인 화면을 열지 못했어요. 잠시 후 다시 시도해 주세요." : null;
          })
        }
      >
        {busy ? "구글로 이동하는 중…" : "구글로 시작하기"}
      </button>
      <ErrorText message={message} />
    </>
  );
}

export function GoogleLink() {
  const { busy, message, run } = useAction();
  return (
    <>
      <button
        type="button"
        className={styles.primaryButton}
        disabled={busy}
        onClick={() =>
          run(async () => {
            markGoogleLink(true);
            let redirecting = false;
            try {
              const { data, error } = await (await createClient()).auth.linkIdentity({
                provider: "google",
                options: { redirectTo: callbackUrl() },
              });
              redirecting = !error && Boolean(data?.url);
              return redirecting ? null : "구글 계정을 연결하지 못했어요. 잠시 후 다시 시도해 주세요.";
            } finally {
              if (!redirecting) markGoogleLink(false);
            }
          })
        }
      >
        {busy ? "구글로 이동하는 중…" : "구글 계정 연결하기"}
      </button>
      <p className={styles.muted}>만든 선물을 구글 계정으로 옮겨요. 만료일은 그대로예요.</p>
      <ErrorText message={message} />
    </>
  );
}

export function AnonymousStart() {
  const { busy, message, run } = useAction();
  return (
    <>
      <button
        type="button"
        className={styles.secondaryButton}
        disabled={busy}
        onClick={() =>
          run(async () => {
            const { error } = await (await createClient()).auth.signInAnonymously();
            if (error) {
              return error.status === 429
                ? "지금 시작하는 사람이 많아요. 잠시 후 다시 시도해 주세요."
                : "시작하지 못했어요. 잠시 후 다시 시도해 주세요.";
            }
            window.location.replace("/my");
            return null;
          })
        }
      >
        {busy ? "준비하는 중…" : "로그인 없이 시작하기"}
      </button>
      <ErrorText message={message} />
    </>
  );
}

export function SignOut({ isAnonymous }: { isAnonymous: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const { busy, message, run } = useAction();

  const signOut = () =>
    run(async () => {
      const { error } = await (await createClient()).auth.signOut();
      if (error) return "로그아웃하지 못했어요. 다시 시도해 주세요.";
      window.location.replace("/start");
      return null;
    });

  if (isAnonymous && confirming) {
    return (
      <div className={styles.notice} role="alertdialog" aria-labelledby="signout-warn">
        <p id="signout-warn">
          로그아웃하면 로그인 없이 만든 선물을 다시 수정하거나 삭제할 수 없어요. 이미 보낸 링크는 보관 기간 동안 계속
          열려요.
        </p>
        <div className={styles.row}>
          <button type="button" className={styles.dangerButton} disabled={busy} onClick={signOut}>
            그래도 로그아웃
          </button>
          <button type="button" className={styles.secondaryButton} onClick={() => setConfirming(false)}>
            취소
          </button>
        </div>
        <ErrorText message={message} />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className={styles.textButton}
        disabled={busy}
        onClick={() => (isAnonymous ? setConfirming(true) : signOut())}
      >
        로그아웃
      </button>
      <ErrorText message={message} />
    </>
  );
}
