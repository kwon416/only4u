import Link from "next/link";
import { PostPage } from "@/components/post/PostPage";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <PostPage>
      <main className={styles.page}>
        <h1>페이지를 찾을 수 없어요</h1>
        <p>입력한 주소가 정확한지 확인해 주세요.</p>
        <Link className={styles.homeLink} href="/" prefetch={false}>소개 화면으로 돌아가기</Link>
      </main>
    </PostPage>
  );
}
