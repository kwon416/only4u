"use client";

import Link from "next/link";
import { WinterPage } from "@/components/winter/WinterBand";
import styles from "./not-found.module.css";

// 화면을 그리다 서버 오류가 났을 때. 내부 세부 내용은 보여 주지 않는다.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <WinterPage>
      <main className={styles.page}>
        <h1>잠시 문제가 생겼어요</h1>
        <p>화면을 불러오지 못했어요. 잠시 후 다시 시도해 주세요. 저장된 선물은 그대로 있어요.</p>
        <p>
          <button type="button" className={styles.homeLink} onClick={reset}>
            다시 시도
          </button>
        </p>
        <p>
          <Link href="/my">내 선물로 가기</Link>
        </p>
      </main>
    </WinterPage>
  );
}
