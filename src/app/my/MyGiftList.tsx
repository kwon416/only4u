"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NewGiftButton } from "./NewGiftButton";
import styles from "./my.module.css";

export type MyGift = {
  giftId: string;
  status: "draft" | "published" | "expired" | "suspended";
  recipientName: string | null;
  isExpired: boolean;
  updatedAt: string;
  draftExpiresAt: string;
  expiresAt: string | null;
  hasUnpublishedChanges: boolean;
};

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
});
const fmt = (iso: string | null) => (iso ? dateFormat.format(new Date(iso)) : "");

const BADGE: Record<MyGift["status"], { text: string; tone: "live" | "bad" | "plain" }> = {
  draft: { text: "작성 중", tone: "plain" },
  published: { text: "보낸 선물", tone: "live" },
  expired: { text: "보관 기간 끝남", tone: "bad" },
  suspended: { text: "노출 중지됨", tone: "bad" },
};

function detail(g: MyGift): string {
  switch (g.status) {
    case "draft":
      return `아직 보내지 않았어요 · ${fmt(g.draftExpiresAt)}까지 보관`;
    case "published":
      return `${fmt(g.expiresAt)}까지 열려요${g.hasUnpublishedChanges ? " · 고친 내용은 아직 보내지 않았어요" : ""}`;
    case "expired":
      return "링크와 사진이 더 이상 열리지 않아요. 남은 내용은 곧 자동으로 지워져요.";
    case "suspended":
      return "운영 정책에 따라 링크가 열리지 않아요. 삭제만 할 수 있어요.";
  }
}

function GiftCard({ gift, onDeleted }: { gift: MyGift; onDeleted: (giftId: string) => void }) {
  const [step, setStep] = useState<"idle" | "confirm" | "deleting">("idle");
  const [error, setError] = useState<string | null>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const name = gift.recipientName ? `${gift.recipientName}에게` : "받는 사람 미정";
  const badge = BADGE[gift.status];
  const editable = gift.status === "draft" || gift.status === "published";
  const titleId = `gift-${gift.giftId}`;

  useEffect(() => {
    if (step === "confirm") confirmRef.current?.focus();
  }, [step]);

  const remove = async () => {
    if (step === "deleting") return;
    setStep("deleting");
    setError(null);
    try {
      const response = await fetch(`/api/gifts/${gift.giftId}`, { method: "DELETE" });
      if (response.status === 204) {
        onDeleted(gift.giftId);
        return;
      }
      const body = await response.json().catch(() => null);
      setError(typeof body?.message === "string" ? body.message : "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } catch {
      setError("인터넷 연결을 확인한 뒤 다시 시도해 주세요. 아직 삭제되지 않았어요.");
    }
    setStep("confirm");
  };

  return (
    <li className={styles.card} aria-labelledby={titleId}>
      <div className={styles.cardHead}>
        <span className={`${styles.badge} ${badge.tone === "live" ? styles.badgeLive : badge.tone === "bad" ? styles.badgeBad : ""}`}>
          {badge.text}
        </span>
        <h2 id={titleId} className={styles.giftName}>
          {name}
        </h2>
        <p className={styles.muted} suppressHydrationWarning>
          {detail(gift)}
        </p>
      </div>

      <div className={styles.actions}>
        {editable && (
          <Link className={styles.action} href={`/create/${gift.giftId}`}>
            {gift.status === "published" ? "고치기" : "이어서 쓰기"}
          </Link>
        )}
        {gift.status === "published" && (
          <Link className={styles.action} href={`/share/${gift.giftId}`}>
            링크 보기
          </Link>
        )}
        {step === "idle" && (
          <button type="button" className={styles.danger} onClick={() => setStep("confirm")} aria-label={`${name} 선물 삭제`}>
            삭제
          </button>
        )}
      </div>

      {step !== "idle" && (
        <div className={styles.confirm} role="group" aria-label="삭제 확인">
          <p>
            <strong>이 선물을 삭제할까요?</strong>
          </p>
          <p>삭제하면 링크와 사진이 바로 열리지 않고, 되돌릴 수 없어요. 받은 사람이 이미 저장하거나 캡처한 내용은 지울 수 없어요.</p>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <button ref={confirmRef} type="button" className={styles.dangerFilled} disabled={step === "deleting"} onClick={remove}>
              {step === "deleting" ? "삭제하는 중…" : "삭제하기"}
            </button>
            <button type="button" className={styles.action} disabled={step === "deleting"} onClick={() => setStep("idle")}>
              취소
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export function MyGiftList({ gifts, isAnonymous }: { gifts: MyGift[]; isAnonymous: boolean }) {
  const router = useRouter();
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  const [message, setMessage] = useState<string | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const visible = gifts.filter((g) => !removed.has(g.giftId));
  // 서버의 만료 판정을 사용하고, 삭제가 확인된 선물은 즉시 한도에서 뺀다.
  const canCreate = !isAnonymous || visible.every((gift) => gift.isExpired);

  useEffect(() => {
    if (message) statusRef.current?.focus();
  }, [message]);

  const onDeleted = (giftId: string) => {
    setRemoved((prev) => new Set(prev).add(giftId));
    setMessage("선물을 삭제했어요. 보낸 링크와 사진은 이제 열리지 않아요.");
    // 새 선물 만들기 가능 여부(비로그인 1개 제한) 등을 서버 기준으로 다시 그린다.
    router.refresh();
  };

  return (
    <section aria-label="선물 목록">
      {visible.length > 0 && (canCreate ? <NewGiftButton /> : (
        <p className={styles.notice}>
          로그인 없이는 선물을 하나만 만들 수 있어요. 만든 선물을 이어서 쓰거나, <Link href="/start">구글 계정을 연결</Link>하면 더 만들 수
          있어요.
        </p>
      ))}
      {message && (
        <p ref={statusRef} className={styles.status} role="status" tabIndex={-1}>
          {message}
        </p>
      )}
      {visible.length === 0 ? (
        <div className={styles.emptyList}>
          <p>아직 만든 선물이 없어요.</p>
          {canCreate && <NewGiftButton />}
        </div>
      ) : (
        <ul className={styles.list}>
          {visible.map((g) => (
            <GiftCard key={g.giftId} gift={g} onDeleted={onDeleted} />
          ))}
        </ul>
      )}
      {isAnonymous && visible.length > 0 && (
        <p className={styles.help}>로그인 없이 만든 선물은 이 브라우저에서만 고치거나 지울 수 있어요.</p>
      )}
    </section>
  );
}
