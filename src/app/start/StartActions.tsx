"use client";

import { useEffect, useRef, useState } from "react";
import { loadSupabase, useWarmSupabase } from "@/lib/supabase/lazy-client";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { createGiftAndOpen } from "../actions/create-gift";
import styles from "./start.module.css";

function useAction() {
  useWarmSupabase();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function run(fn: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const failure = await fn();
      if (failure) setMessage(failure);
    } catch (error) {
      // redirect는 예외로 전달된다. 화면 이동이면 그대로 둔다.
      if (isRedirectError(error)) throw error;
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
            const { error } = await (await loadSupabase()).auth.signInWithOAuth({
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
            const { error } = await (await loadSupabase()).auth.signInAnonymously();
            if (error) {
              return error.status === 429
                ? "지금 시작하는 사람이 많아요. 잠시 후 다시 시도해 주세요."
                : "시작하지 못했어요. 잠시 후 다시 시도해 주세요.";
            }
            // 처음 시작하는 사람은 만든 것이 없으니 목록을 거치지 않고 바로 작성 화면을 연다.
            return (await createGiftAndOpen()).message;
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
  const cancelRef = useRef<HTMLButtonElement>(null);
  const signOutRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);
  const { busy, message, run } = useAction();

  const signOut = () =>
    run(async () => {
      const { error } = await (await loadSupabase()).auth.signOut();
      if (error) return "로그아웃하지 못했어요. 다시 시도해 주세요.";
      window.location.replace("/start");
      return null;
    });

  if (isAnonymous && confirming) {
    return (
      <div className={styles.notice} role="group" aria-labelledby="signout-warn">
        <p id="signout-warn">
          로그아웃하면 로그인 없이 만든 선물을 다시 수정하거나 삭제할 수 없어요. 이미 보낸 링크는 보관 기간 동안 계속
          열려요.
        </p>
        <div className={styles.row}>
          <button type="button" className={styles.dangerButton} disabled={busy} onClick={signOut}>
            그래도 로그아웃
          </button>
          <button ref={cancelRef} type="button" className={styles.secondaryButton} disabled={busy}
            onClick={() => {
              setConfirming(false);
              requestAnimationFrame(() => signOutRef.current?.focus());
            }}>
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
        ref={signOutRef}
        disabled={busy}
        onClick={() => (isAnonymous ? setConfirming(true) : signOut())}
      >
        로그아웃
      </button>
      <ErrorText message={message} />
    </>
  );
}
