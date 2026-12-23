"use client";

import { toast } from "@/components/toast/store";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getCopyLinkToken } from "./copy-link";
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
  published: { text: "발행 완료", tone: "live" },
  expired: { text: "보관 기간 끝남", tone: "bad" },
  suspended: { text: "노출 중지됨", tone: "bad" },
};

function detail(g: MyGift): string {
  switch (g.status) {
    case "draft":
      return `${fmt(g.updatedAt)} 저장 · ${fmt(g.draftExpiresAt)}까지 보관`;
    case "published":
      return `${fmt(g.expiresAt)}까지 열려요${g.hasUnpublishedChanges ? " · 반영하지 않은 수정 내용이 있어요" : ""}`;
    case "expired":
      return "링크가 닫혔어요. 곧 자동으로 지워져요.";
    case "suspended":
      return "운영 정책으로 링크가 닫혔어요. 삭제만 할 수 있어요.";
  }
}

function GiftCard({ gift, onDeleted }: { gift: MyGift; onDeleted: (giftId: string) => void }) {
  const [step, setStep] = useState<"idle" | "confirm" | "deleting">("idle");
  const [error, setError] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  // 삭제 확인을 취소하면 돌아갈 버튼(더 보기 또는 삭제)
  const menuRef = useRef<HTMLElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const name = gift.recipientName ? `${gift.recipientName}에게` : "받는 사람 미정";
  const badge = BADGE[gift.status];
  const editable = gift.status === "draft" || gift.status === "published";
  const titleId = `gift-${gift.giftId}`;

  useEffect(() => {
    if (step === "confirm") confirmRef.current?.focus();
  }, [step]);

  const copyLink = async () => {
    if (copying) return;
    setCopyFailed(false);
    setCopying(true);
    try {
      if (typeof ClipboardItem !== "function" || !navigator.clipboard?.write) throw new Error("clipboard_unavailable");
      // Safari에서도 클릭의 사용자 활성화를 유지하도록 서버 결과를 기다리는 동안 쓰기를 시작한다.
      const content = getCopyLinkToken(gift.giftId).then((token) => {
        if (!token) throw new Error("link_unavailable");
        return new Blob([`${window.location.origin}/g#${token}`], { type: "text/plain" });
      });
      const write = Promise.resolve().then(() => navigator.clipboard.write([
        new ClipboardItem({ "text/plain": content }),
      ]));
      await Promise.all([content, write]);
      toast("링크를 복사했어요. 메신저에 붙여 넣어 보내 주세요.");
    } catch {
      setCopyFailed(true);
    } finally {
      setCopying(false);
    }
  };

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
        <h2 id={titleId} className={styles.giftName} tabIndex={-1}>
          {name}
        </h2>
        <p className={styles.muted} suppressHydrationWarning>
          {detail(gift)}
        </p>
      </div>

      <div className={styles.actions}>
        {gift.status === "published" && (
          <button type="button" className={styles.actionPrimary} onClick={copyLink} disabled={copying}
            aria-describedby={copyFailed ? `${titleId}-copy-help` : undefined}>
            {copying ? "복사하는 중…" : "링크 복사"}
          </button>
        )}
        {editable && (
          <Link className={gift.status === "draft" ? styles.actionPrimary : styles.action} href={`/create/${gift.giftId}`}>
            {gift.status === "published" ? "수정하기" : "이어서 쓰기"}
          </Link>
        )}
        {/* 닫힌 것은 할 수 있는 일이 삭제뿐이라 더 보기를 거치지 않는다. */}
        {step === "idle" && !editable && (
          <button ref={(node) => { menuRef.current = node; }} type="button" className={styles.danger} onClick={() => setStep("confirm")} aria-label={`${name} 선물 삭제`}>
            삭제
          </button>
        )}
        {step === "idle" && editable && (
          <details className={styles.giftOptions}>
            <summary ref={menuRef} className={styles.action} aria-label={`${name} 선물 더 보기`}>더 보기</summary>
            <div className={styles.optionActions}>
              {gift.status === "published" && (
                <Link className={styles.action} prefetch={false} href={`/share/${gift.giftId}`}>링크 보기</Link>
              )}
              <button type="button" className={styles.danger} onClick={() => setStep("confirm")} aria-label={`${name} 선물 삭제`}>
                삭제
              </button>
            </div>
          </details>
        )}
      </div>

      {copyFailed && gift.status === "published" && (
        <p className={styles.error} id={`${titleId}-copy-help`} role="alert">
          링크를 복사하지 못했어요. <Link prefetch={false} href={`/share/${gift.giftId}`}>링크 보기</Link>에서 다시 시도해 주세요.
        </p>
      )}

      {step !== "idle" && (
        <div className={styles.confirm} role="group" aria-label="삭제 확인">
          <p>
            <strong>이 선물을 삭제할까요?</strong>
          </p>
          <p>링크가 바로 닫히고 되돌릴 수 없어요. 이미 저장·캡처된 내용은 지울 수 없어요.</p>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <button ref={confirmRef} type="button" className={styles.dangerFilled} disabled={step === "deleting"} onClick={remove}>
              {step === "deleting" ? "삭제하는 중…" : "삭제하기"}
            </button>
            <button type="button" className={styles.action} disabled={step === "deleting"} onClick={() => {
              setStep("idle");
              requestAnimationFrame(() => menuRef.current?.focus());
            }}>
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
  const visible = gifts.filter((g) => !removed.has(g.giftId));
  // 서버의 만료 판정을 사용하고, 삭제가 확인된 선물은 즉시 한도에서 뺀다.
  const canCreate = !isAnonymous || visible.every((gift) => gift.isExpired);

  const listRef = useRef<HTMLElement>(null);

  const onDeleted = (giftId: string) => {
    // 누른 버튼이 카드와 함께 사라지므로 다음(없으면 앞) 선물 이름으로, 마지막 선물이었으면 '새 선물 만들기'로 포커스를 옮긴다.
    const index = visible.findIndex((g) => g.giftId === giftId);
    const neighbor = visible[index + 1] ?? visible[index - 1];
    requestAnimationFrame(() => {
      const target = neighbor ? document.getElementById(`gift-${neighbor.giftId}`) : listRef.current?.querySelector("button");
      (target ?? listRef.current)?.focus();
    });
    setRemoved((prev) => new Set(prev).add(giftId));
    toast("선물을 삭제했어요. 보낸 링크와 사진은 이제 열리지 않아요.");
    // 새 선물 만들기 가능 여부(비로그인 1개 제한) 등을 서버 기준으로 다시 그린다.
    router.refresh();
  };

  return (
    <section aria-label="선물 목록" ref={listRef} tabIndex={-1}>
      {visible.length > 0 && (canCreate ? <NewGiftButton /> : (
        <p className={styles.notice}>
          로그인 없이는 선물을 하나만 만들 수 있어요. 더 만들려면 <Link href="/start">구글로 저장</Link>해 주세요.
        </p>
      ))}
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
    </section>
  );
}
