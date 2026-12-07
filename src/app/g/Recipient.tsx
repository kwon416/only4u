"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore, type ComponentType } from "react";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import type { LazyGiftRendererProps, LoadGiftResult, RenderCover, RenderGift } from "@/components/gift-renderer/types";
import styles from "./g.module.css";

// TODO(X4): Codex X4가 병합되면 GiftRenderer가 LazyGiftRendererProps를 직접 받는다. 그때 이 변환을 지운다.
const LazyRenderer = GiftRenderer as unknown as ComponentType<LazyGiftRendererProps>;

type State =
  | { kind: "loading" }
  | { kind: "cover"; token: string; cover: RenderCover }
  | { kind: "unavailable"; token: string; message: string }
  | { kind: "error"; token: string; message: string };

const NETWORK_MESSAGE = "선물을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
const NO_LINK_MESSAGE = "링크가 끝까지 복사되지 않았을 수 있어요. 보낸 사람에게 링크 전체를 다시 받아 주세요.";

async function postView(path: string, token: string): Promise<{ status: number; body: Record<string, unknown> | null } | null> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      cache: "no-store",
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  } catch {
    return null;
  }
}

const messageOf = (body: Record<string, unknown> | null, fallback: string) =>
  typeof body?.message === "string" ? body.message : fallback;

function coverState(token: string, result: Awaited<ReturnType<typeof postView>>): State {
  if (!result) return { kind: "error", token, message: NETWORK_MESSAGE };
  const cover = result.body?.cover as RenderCover | undefined;
  if (result.status === 200 && cover) return { kind: "cover", token, cover };
  if (result.status === 404 || result.status === 403) {
    return { kind: "unavailable", token, message: messageOf(result.body, NO_LINK_MESSAGE) };
  }
  return { kind: "error", token, message: messageOf(result.body, NETWORK_MESSAGE) };
}

// 비밀값은 # 뒤에 있어 서버가 볼 수 없으므로 브라우저에서 읽는다. 같은 탭에서 다른 링크를 붙여 넣으면 새로 연다.
function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readHash = () => window.location.hash.slice(1);

export function Recipient() {
  const hashToken = useSyncExternalStore(subscribeHash, readHash, () => null);
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!hashToken) return;
    let active = true;
    postView("/api/view/cover", hashToken).then((result) => {
      if (active) setState(coverState(hashToken, result));
    });
    return () => {
      active = false;
    };
  }, [hashToken]);

  const retryCover = (token: string) => {
    setState({ kind: "loading" });
    postView("/api/view/cover", token).then((result) => setState(coverState(token, result)));
  };

  // 지금 주소의 링크에 대한 결과만 쓴다(링크가 바뀌는 사이의 이전 결과는 무시).
  const view: State =
    hashToken === null
      ? { kind: "loading" }
      : hashToken === ""
        ? { kind: "unavailable", token: "", message: NO_LINK_MESSAGE }
        : state.kind !== "loading" && state.token === hashToken
          ? state
          : { kind: "loading" };

  const token = view.kind === "cover" ? view.token : null;
  const loadGift = useCallback(async (): Promise<LoadGiftResult> => {
    if (!token) return { ok: false, message: NETWORK_MESSAGE, retryable: true };
    const result = await postView("/api/view/open", token);
    if (!result) return { ok: false, message: NETWORK_MESSAGE, retryable: true };
    const gift = result.body?.gift as RenderGift | undefined;
    if (result.status === 200 && gift) return { ok: true, gift };
    const retryable = result.status === 429 || result.status >= 500;
    return { ok: false, message: messageOf(result.body, NETWORK_MESSAGE), retryable };
  }, [token]);

  if (view.kind === "cover") {
    return (
      <main className={styles.main}>
        <LazyRenderer key={view.token} mode="recipient" cover={view.cover} loadGift={loadGift} reportHref="/report" />
      </main>
    );
  }

  return (
    <main className={styles.main}>
      <div className={styles.panel}>
        {view.kind === "loading" ? (
          <p role="status">선물을 확인하는 중…</p>
        ) : (
          <>
            <h1 className={styles.title}>{view.kind === "unavailable" ? "열 수 없는 링크예요" : "잠시 문제가 생겼어요"}</h1>
            <p role="alert">{view.message}</p>
            {view.kind === "unavailable" && (
              <p className={styles.muted}>보관 기간이 끝났거나 보낸 사람이 지운 선물도 열리지 않아요.</p>
            )}
            {view.kind === "error" && (
              <button
                type="button"
                className={styles.button}
                onClick={() => retryCover(view.token)}
              >
                다시 시도
              </button>
            )}
          </>
        )}
      </div>
      <footer className={styles.footer}>
        <Link href="/">only4u</Link>
        <Link href="/report">신고·노출 중지 요청</Link>
      </footer>
    </main>
  );
}
