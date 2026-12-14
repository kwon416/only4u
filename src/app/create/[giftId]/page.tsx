import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loadOwnerDraft } from "@/lib/draft/load";
import { isUuid } from "@/lib/http/api";
import { Editor } from "@/components/editor/Editor";
import styles from "../create.module.css";
import { WinterPage } from "@/components/winter/WinterBand";

export const metadata: Metadata = { title: "선물 만들기 · only4u", robots: { index: false } };

export default async function EditGiftPage({ params }: PageProps<"/create/[giftId]">) {
  const { giftId } = await params;
  if (!isUuid(giftId)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/start");

  const { draft, error } = await loadOwnerDraft(user.id, giftId.toLowerCase());
  if (error) throw new Error("draft_load_failed");
  if (!draft) notFound();

  if (draft.isExpired || draft.status !== "active") {
    return (
      <WinterPage>
        <main className={styles.main}>
          <h1 className={styles.title}>{draft.isExpired ? "보관 기간이 끝난 선물이에요" : "지금은 수정할 수 없는 선물이에요"}</h1>
          <p>
            {draft.isExpired
              ? "보관 기간이 끝나 더 고치거나 다시 보낼 수 없어요. 새 선물을 만들어 주세요."
              : "운영 정책에 따라 이 선물은 지금 수정할 수 없어요."}
          </p>
          <p>
            <Link href="/my">내 선물로 돌아가기</Link>
          </p>
        </main>
      </WinterPage>
    );
  }

  // 선물이 바뀌면 편집기 상태를 새로 만든다.
  return (
    <WinterPage editing>
      <Editor key={draft.giftId} initial={draft} isAnonymous={user.isAnonymous} />
    </WinterPage>
  );
}
