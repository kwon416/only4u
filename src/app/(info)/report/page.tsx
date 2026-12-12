import type { Metadata } from "next";
import Link from "next/link";
import styles from "../info.module.css";
import { WinterPage } from "@/components/winter/WinterBand";

export const metadata: Metadata = { title: "신고·노출 중지 요청 | only4u" };

export default function ReportPage() {
  return (
    <WinterPage>
      <main className={styles.guide}>
        <Link className={styles.back} href="/">only4u 홈</Link>
        <h1>신고·노출 중지 요청</h1>
        <p>동의 없이 올라온 사진이나 개인정보 등 내려야 할 선물이 있다면 운영자에게 노출 중지를 요청할 수 있어요.</p>
        <section aria-labelledby="request">
          <h2 id="request">요청에 적어 주세요</h2>
          <ol>
            <li>문제가 있는 선물의 전체 링크를 복사해 주세요.</li>
            <li>노출 중지가 필요한 이유를 간단히 적어 주세요. 예를 들어 내 사진이 동의 없이 쓰였거나 불쾌한 내용이 있다고 알려 주세요.</li>
          </ol>
          <p>선물 링크는 공개 게시물에 올리지 말고 운영자에게만 보내 주세요. 사진이나 편지 원문을 따로 첨부할 필요는 없어요.</p>
          <p>운영자가 확인한 뒤 노출을 중지하면 해당 링크는 더 이상 열리지 않아요.</p>
          <p>신고자의 정보는 선물을 만든 사람에게 전달하지 않아요.</p>
        </section>
        <section aria-labelledby="contact">
          <h2 id="contact">운영 연락처</h2>
          <p className={styles.contact}>
            이메일 <a href="mailto:bbbggg111@naver.com">bbbggg111@naver.com</a>
          </p>
          <p>메일 제목에 ‘노출 중지 요청’이라고 적어 주세요.</p>
        </section>
        <footer className={styles.footer}><Link href="/privacy">개인정보 안내</Link></footer>
      </main>
    </WinterPage>
  );
}
