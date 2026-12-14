"use client";

import { useRef, useState } from "react";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import type { LoadGiftResult } from "@/components/gift-renderer/types";
import { onePhotoGift } from "./fixtures";
import styles from "./page.module.css";

const cover = { recipientName: onePhotoGift.recipientName, senderName: onePhotoGift.senderName, wrap: onePhotoGift.wrap };
const scenarios = [
  { id: "success", label: "1초 뒤 성공" },
  { id: "retry", label: "실패 후 다시 시도하면 성공" },
  { id: "blocked", label: "열 수 없는 선물" },
  { id: "exception", label: "열기 중 예외" },
] as const;
type Scenario = (typeof scenarios)[number]["id"];

function LazySample({ scenario }: { scenario: Scenario }) {
  const calls = useRef(0);
  const [callCount, setCallCount] = useState(0);

  async function loadGift(): Promise<LoadGiftResult> {
    const attempt = ++calls.current;
    setCallCount(attempt);
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    if (scenario === "retry" && attempt === 1) {
      return { ok: false, retryable: true, message: "잠시 선물을 열 수 없어요. 다시 시도해 주세요." };
    }
    if (scenario === "blocked") return { ok: false, retryable: false, message: "더 이상 열 수 없는 선물이에요." };
    if (scenario === "exception") throw new Error("합성 요청 오류");
    return { ok: true, gift: onePhotoGift };
  }

  return (
    <>
      <p>loadGift 호출 횟수: <output id="lazy-call-count">{callCount}</output>회</p>
      <GiftRenderer mode="recipient" cover={cover} loadGift={loadGift} reportHref="#report-example" />
    </>
  );
}

export function LazyExample() {
  const [scenario, setScenario] = useState<Scenario>("success");

  return (
    <>
      <label className={styles.scenario} htmlFor="lazy-scenario">
        열기 시나리오
        <select id="lazy-scenario" value={scenario} onChange={(event) => {
          const selected = scenarios.find(({ id }) => id === event.target.value);
          if (selected) setScenario(selected.id);
        }}>
          {scenarios.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <LazySample key={scenario} scenario={scenario} />
    </>
  );
}
