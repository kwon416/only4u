"use client";

import Link from "next/link";
import { useState } from "react";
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
export function PublishPanel(props: Props) {
  const { giftId, isAnonymous, expiresAt, blockers, onResolve, upToDate, publishing, error, onPublish } = props;
  const [agreed, setAgreed] = useState(false);
  // 이 영역이 열린 시각 기준 예상 만료일. 실제 만료일은 서버가 발행 시각으로 정한다.
  const [openedAt] = useState(() => Date.now());
  const days = isAnonymous ? 7 : 30;
  const republish = expiresAt !== null;
  const canPublish = blockers.length === 0 && agreed && !publishing;

  return (
    <section className={styles.section} aria-labelledby="publish-title">
      <h2 id="publish-title" className={styles.sectionTitle}>
        {republish ? "고친 내용 다시 보내기" : "발행하고 링크 받기"}
      </h2>

      <div className={styles.notice}>
        {republish ? (
          <>
            <p>이미 보낸 링크는 그대로예요. 다시 발행하면 같은 링크에서 고친 내용이 보여요.</p>
            <p>
              열 수 있는 기간은 <strong>{dateFormat.format(new Date(expiresAt))}</strong>까지로, 다시 발행해도 늘어나지 않아요.
            </p>
          </>
        ) : (
          <p>
            지금 발행하면 <strong>{dateFormat.format(new Date(openedAt + days * DAY_MS))}</strong>쯤까지 열 수 있어요. 발행한 때부터{" "}
            {days}일 동안이고, 고치거나 다시 발행해도 늘어나지 않아요. 기간이 끝나면 사진과 글이 자동으로 지워져요.
          </p>
        )}
        <p>링크를 아는 사람은 누구나 열 수 있어요. 링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
        {isAnonymous && <p>로그인 없이 만든 선물은 이 브라우저에서만 고치거나 지울 수 있어요. 브라우저 기록을 지우거나 다른 브라우저로 옮기면 관리할 수 없어요.</p>}
      </div>

      {republish && upToDate && blockers.length === 0 && (
        <p className={styles.help}>
          발행한 내용과 지금 내용이 같아요. <Link href={`/share/${giftId}`}>공유 링크 보기</Link>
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

      <label className={styles.checkRow}>
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>직접 찍었거나 써도 되는 사진이에요. 사진에 나온 사람에게도 보여 줘도 괜찮다는 확인을 받았어요.</span>
      </label>

      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}

      <button type="button" className={styles.primaryButton} disabled={!canPublish} aria-disabled={!canPublish} onClick={onPublish}>
        {publishing ? "발행하는 중…" : republish ? "다시 발행하기" : "발행하고 링크 받기"}
      </button>
      {republish && (
        <p className={styles.help}>
          <Link href={`/share/${giftId}`}>지금 보낸 링크 다시 보기</Link>
        </p>
      )}
    </section>
  );
}
