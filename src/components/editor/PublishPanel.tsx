"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./editor.module.css";

type Props = {
  giftId: string;
  isAnonymous: boolean;
  /** 이미 발행한 선물이면 공개본 만료일 */
  expiresAt: string | null;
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

const DAY_MS = 24 * 60 * 60 * 1000;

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

// 미리보기 아래의 발행 영역. 만료일·접근 범위·업로드 권한 확인을 발행 전에 보여 준다.
export function PublishPanel({ giftId, isAnonymous, expiresAt, blockers, onResolve, upToDate, publishing, error, onPublish, onNavigateShare, needsConsent }: Props) {
  const [agreed, setAgreed] = useState(false);
  // 첫 발행 전에는 예상 시각을 표시한다. 정확한 기한은 서버가 발행 시각으로 확정한다.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (expiresAt) return;
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [expiresAt]);
  const days = isAnonymous ? 7 : 30;
  const republish = expiresAt !== null;
  const canPublish = blockers.length === 0 && (agreed || !needsConsent) && !publishing;

  return (
    <section className={styles.section} aria-labelledby="publish-title">
      <h2 id="publish-title" className={styles.sectionTitle} tabIndex={-1}>
        발행 전 확인
      </h2>

      <div className={styles.notice}>
        <dl className={styles.publishFacts}>
          <div>
            <dt>{republish ? "보관 기한" : "예상 보관 기한"}</dt>
            <dd suppressHydrationWarning>{dateFormat.format(expiresAt ? new Date(expiresAt) : new Date(now + days * DAY_MS))}까지</dd>
          </div>
          <div>
            <dt>공유 범위</dt>
            <dd>링크를 아는 사람</dd>
          </div>
          {isAnonymous && <div><dt>관리 방법</dt><dd>이 브라우저에서만</dd></div>}
        </dl>
        <p>{republish ? "같은 링크에 수정 내용이 반영돼요." : "발행하면 기한이 확정되고 수정해도 늘어나지 않아요."}</p>
        <p>링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
        {isAnonymous && <p>브라우저 기록을 지우면 고치거나 지울 수 없어요.</p>}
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
      {republish && (
        <p className={styles.help}>
          <Link href={`/share/${giftId}`} onNavigate={onNavigateShare}>지금 보낸 링크 다시 보기</Link>
        </p>
      )}
    </section>
  );
}
