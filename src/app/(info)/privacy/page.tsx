import type { Metadata } from "next";
import Link from "next/link";
import styles from "../info.module.css";
import { PostPage } from "@/components/post/PostPage";

export const metadata: Metadata = { title: "개인정보 안내 | only4u" };

export default function PrivacyPage() {
  return (
    <PostPage label="우체국 안내">
      <main className={styles.guide}>
        <h1>개인정보 안내</h1>
        <section aria-labelledby="information">
          <h2 id="information">어떤 정보를 사용하나요?</h2>
          <ul>
            <li>구글 계정 이메일과 이름은 로그인 확인에 사용해요. 로그인 없이 시작하면 익명 식별자만 만들어요.</li>
            <li>제작자가 입력한 받는 사람·보내는 사람 별명, 사진, 사진 설명, 편지, 하나 더 전하는 말, 카드 디자인 선택을 보관해요.</li>
            <li>사진 업로드 요청 수를 세기 위해 IP 주소를 되돌릴 수 없게 변환한 값을 최대 1일 보관해요. IP 주소 원문은 저장하지 않아요.</li>
            <li>로그인 상태를 유지하는 쿠키를 사용해요. 광고 추적 도구는 사용하지 않아요.</li>
            <li>방문자 수를 알기 위해 소개·시작·안내 화면에서만 방문 시각, 화면 주소, 들어온 사이트, 대략적인 지역, 기기·브라우저 종류를 모아요. 통계용 쿠키는 쓰지 않고, 방문자를 구분하는 값은 24시간 뒤 버려져요.</li>
            <li>카드를 만들고 관리하는 화면과 받는 화면에서는 방문 통계를 모으지 않아요.</li>
          </ul>
        </section>
        <section aria-labelledby="purpose">
          <h2 id="purpose">어디에 사용하나요?</h2>
          <p>카드를 만들고 보관하고 전달하는 데 사용해요. 방문 통계는 서비스를 개선하는 데만 사용해요. 작성한 사진과 글을 AI 학습, 홍보, 공개 샘플에 사용하지 않아요.</p>
        </section>
        <section aria-labelledby="photos">
          <h2 id="photos">사진은 어떻게 처리하나요?</h2>
          <p>올린 사진에서 위치 정보(GPS) 등 사진 정보(EXIF)를 지우고, 화면에 표시하기에 알맞은 크기로 바꿔 저장해요. 원본 파일은 변환 직후 삭제해요.</p>
        </section>
        <section aria-labelledby="access">
          <h2 id="access">누가 카드를 볼 수 있나요?</h2>
          <p>발행한 링크를 아는 사람은 로그인 없이 카드를 열 수 있어요. 링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
        </section>
        <section aria-labelledby="retention">
          <h2 id="retention">언제까지 보관하나요?</h2>
          <ul>
            <li>구글 로그인으로 만들면 미발행 초안은 마지막 수정 후 30일, 발행한 카드는 최초 발행 후 30일 동안 보관해요.</li>
            <li>로그인 없이 만들면 미발행 초안은 마지막 수정 후 7일, 발행한 카드는 최초 발행 후 7일 동안 보관해요.</li>
            <li>로그인 없이 만든 카드를 구글로 저장하면 그때부터 구글 로그인과 같은 기간을 적용해요.</li>
          </ul>
          <p>발행한 카드는 수정하거나 다시 발행해도 만료일이 늘어나지 않아요. 만료되거나 삭제하면 링크와 사진은 즉시 열 수 없게 되고, 저장소의 내용은 24시간 안에 정리해요.</p>
        </section>
        <section aria-labelledby="deletion">
          <h2 id="deletion">카드를 지우려면 어떻게 하나요?</h2>
          <p>‘내 카드’ 화면에서 직접 삭제할 수 있어요. 로그인 없이 만들었다면 만들 때 사용한 브라우저에서만 삭제할 수 있어요. 브라우저 데이터를 지웠거나 다른 기기를 사용한다면 운영 연락처로 삭제를 요청해 주세요.</p>
          <p>받은 사람이 이미 저장하거나 캡처한 내용은 회수할 수 없어요.</p>
        </section>
        <section aria-labelledby="providers">
          <h2 id="providers">처리 위탁과 저장 위치</h2>
          <ul>
            <li>Supabase: 데이터베이스와 사진 저장(서울 리전)</li>
            <li>Vercel: 웹 서비스 운영, 방문 통계</li>
            <li>Google: 구글 계정 로그인</li>
          </ul>
        </section>
        <section aria-labelledby="contact">
          <h2 id="contact">문의와 삭제 요청</h2>
          <p className={styles.contact}>
            이메일 <a href="mailto:bbbggg111@naver.com">bbbggg111@naver.com</a>
          </p>
          <p>로그인 없이 만든 카드를 관리할 수 없게 됐다면 카드 링크와 함께 삭제를 요청해 주세요.</p>
          <p>시행일 2026년 12월 23일</p>
        </section>
        <footer className={styles.footer}><Link href="/report">신고·노출 중지 요청</Link></footer>
      </main>
    </PostPage>
  );
}
