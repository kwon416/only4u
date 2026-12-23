"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { estimatePublishExpiry, publishExpiryNotice } from "@/lib/draft/publish-expiry";
import styles from "./editor.module.css";

type Props = {
  giftId: string;
  isAnonymous: boolean;
  /** 이미 발행한 선물이면 공개본 만료일 */
  expiresAt: string | null;
  /** 발행 응답으로 확인한 실제 만료일 */
  confirmedExpiresAt: string | null;
  /** 발행 전에 해결해야 할 것(비어 있으면 발행 가능) */
  blockers: { message: string; target: string }[];
  onResolve: (target: string) => void;
  /** 현재 공개본과 저장된 초안이 같으면 true */
  upToDate: boolean;
  publishing: boolean;
  error: string | null;
  onPublish: () => void;
  onNavigateShare: (event: { preventDefault: () => void }) => void;
  /** false면 이미 동의받은 사진만 있어 다시 묻지 않는다(재발행). */
  needsConsent: boolean;
};

// 미리보기 아래의 발행 영역. 만료일·접근 범위·업로드 권한 확인을 발행 전에 보여 준다.
export function PublishPanel({ giftId, isAnonymous, expiresAt, confirmedExpiresAt, blockers, onResolve, upToDate, publishing, error, onPublish, onNavigateShare, needsConsent }: Props) {
  const [agreed, setAgreed] = useState(false);
  const [estimatedExpiresAt, setEstimatedExpiresAt] = useState<string | null>(null);
  const [clockUnavailable, setClockUnavailable] = useState(false);
  useEffect(() => {
    if (expiresAt || confirmedExpiresAt) return;
    let stopped = false;
    let request: AbortController | null = null;
    let sample: { serverNow: number; receivedAt: number } | null = null;
    const update = () => {
      if (sample) setEstimatedExpiresAt(estimatePublishExpiry(sample.serverNow, performance.now() - sample.receivedAt, isAnonymous));
    };
    const refresh = async () => {
      if (request) return;
      const controller = new AbortController();
      request = controller;
      const timeout = window.setTimeout(() => controller.abort(), 8_000);
      try {
        const response = await fetch("/api/gifts/server-time", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("server_time_failed");
        const body = await response.json();
        if (typeof body.serverNow !== "number" || !Number.isFinite(body.serverNow)) throw new Error("server_time_invalid");
        if (stopped) return;
        sample = { serverNow: body.serverNow, receivedAt: performance.now() };
        setClockUnavailable(false);
        update();
      } catch {
        if (!stopped && !sample) setClockUnavailable(true);
      } finally {
        window.clearTimeout(timeout);
        request = null;
      }
    };
    void refresh();
    const timer = window.setInterval(() => {
      // 서버 시각을 못 받았다면 30초마다 재시도한다. 정상일 때는 5분마다 동기화한다.
      if (!sample || performance.now() - sample.receivedAt >= 300_000) void refresh();
    }, 30_000);
    // 서버 시각을 기준으로 경과 시간을 더해 자정 직후에도 표시 날짜를 갱신한다.
    const ticker = window.setInterval(update, 1_000);
    const resume = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", resume);
    return () => {
      stopped = true;
      request?.abort();
      window.clearInterval(timer);
      window.clearInterval(ticker);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [expiresAt, confirmedExpiresAt, isAnonymous]);
  const republish = expiresAt !== null;
  const expiry = publishExpiryNotice(expiresAt, confirmedExpiresAt, estimatedExpiresAt);
  const canPublish = expiry.date !== null && blockers.length === 0 && (agreed || !needsConsent) && !publishing;

  return (
    <section className={styles.section} aria-labelledby="publish-title">
      <h2 id="publish-title" className={styles.sectionTitle} tabIndex={-1}>
        발행 전 확인
      </h2>

      <div className={styles.notice}>
        {republish ? (
          <p>
            같은 링크에 수정 내용이 보여요. <strong suppressHydrationWarning>{expiry.date}</strong>까지 열려요.
          </p>
        ) : expiry.date !== null ? (
          <p>
            <strong>{expiry.date}</strong>{expiry.exact ? "까지" : "쯤까지"} 열리고 그 뒤 자동으로 지워져요. 고쳐도 늘어나지 않아요.
          </p>
        ) : (
          <p>{clockUnavailable ? "만료 예정일을 확인하지 못했어요. 인터넷 연결을 확인한 뒤 잠시 기다려 주세요." : "만료 예정일을 확인하고 있어요."}</p>
        )}
        <p>링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
        {isAnonymous && <p>이 브라우저에서만 고치거나 지울 수 있어요. 브라우저 기록을 지우면 관리할 수 없어요.</p>}
      </div>

      {republish && upToDate && blockers.length === 0 && (
        <p className={styles.help}>
          고친 내용이 없어요. <Link href={`/share/${giftId}`} onNavigate={onNavigateShare}>링크 보기</Link>
        </p>
      )}

      {blockers.length > 0 && (
        <div className={styles.alert}>
          <p>
            <strong>발행하려면 먼저 확인해 주세요</strong>
          </p>
          <ul>
            {blockers.map((b) => (
              <li key={`${b.target}:${b.message}`}>
                <button type="button" className={styles.issueLink} onClick={() => onResolve(b.target)}>{b.message}</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {needsConsent && (
        <label className={styles.checkRow}>
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>써도 되는 사진이고, 사진 속 사람에게도 허락을 받았어요.</span>
        </label>
      )}

      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}

      <button type="button" className={styles.primaryButton} disabled={!canPublish} aria-disabled={!canPublish} onClick={onPublish}>
        {publishing ? "발행하는 중…" : republish ? "수정 내용 반영하기" : "발행하고 링크 받기"}
      </button>
      {republish && !(upToDate && blockers.length === 0) && (
        <p className={styles.help}>
          <Link href={`/share/${giftId}`} onNavigate={onNavigateShare}>지금 보낸 링크 다시 보기</Link>
        </p>
      )}
    </section>
  );
}
