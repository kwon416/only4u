import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loadOwnerDraft } from "@/lib/draft/load";
import { isUuid } from "@/lib/http/api";
import { Editor } from "@/components/editor/Editor";
import styles from "../create.module.css";
import { PostPage } from "@/components/post/PostPage";

export const metadata: Metadata = { title: "카드 만들기 · only4u", robots: { index: false } };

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
      <PostPage label="보내는 편지">
        <main className={styles.main}>
          <h1 className={styles.title}>{draft.isExpired ? "보관 기간이 끝난 카드예요" : "지금은 수정할 수 없는 카드예요"}</h1>
          <p>
            {draft.isExpired
              ? "새 카드를 만들어 주세요."
              : "운영 정책에 따라 중지된 카드예요."}
          </p>
          <p>
            <Link href="/my">내 카드로 돌아가기</Link>
          </p>
        </main>
      </PostPage>
    );
  }

  // 선물이 바뀌면 편집기 상태를 새로 만든다.
  return (
    <PostPage editing wide label="보내는 편지">
      <Editor key={draft.giftId} initial={draft} isAnonymous={user.isAnonymous} />
    </PostPage>
  );
}
