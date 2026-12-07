import { notFound } from "next/navigation";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import { longLetterGift, noHintGift, sixPhotoGift } from "./fixtures";
import { PreviewExample } from "./PreviewExample";
import { LazyExample } from "./LazyExample";
import styles from "./page.module.css";

export default function RendererDevPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>공용 렌더러 확인</h1>
        <p>사진과 문구는 모두 합성 데이터예요. 각 선물의 열기 버튼을 눌러 장면을 확인하세요.</p>
        <p>Tab으로 버튼에 이동하고 Enter 또는 Space로 조작할 수 있어요.</p>
      </header>
      <section className={styles.example} aria-labelledby="one-photo">
        <h2 id="one-photo">사진 1장 · 미리보기</h2>
        <PreviewExample />
      </section>
      <section className={styles.example} aria-labelledby="six-photos">
        <h2 id="six-photos">사진 6장 · 수신 화면</h2>
        <p>세 번째 사진은 의도한 실패 사례예요. 다시 시도한 뒤 다음 버튼으로 계속 읽어 보세요.</p>
        <GiftRenderer gift={sixPhotoGift} mode="recipient" reportHref="#report-example" />
      </section>
      <section className={styles.example} aria-labelledby="long-letter">
        <h2 id="long-letter">긴 한글 편지 · 2,000자</h2>
        <p>긴 별명, 이모지, 줄바꿈을 포함해요. 화면을 확대하고 아래로 스크롤해 마지막 문장까지 확인하세요.</p>
        <GiftRenderer gift={longLetterGift} mode="preview" />
      </section>
      <section className={styles.example} aria-labelledby="no-hint">
        <h2 id="no-hint">힌트 없음 · 수신 화면</h2>
        <p>편지가 마지막 장면이에요. 태그처럼 생긴 문장도 일반 글자로 표시돼요.</p>
        <GiftRenderer gift={noHintGift} mode="recipient" />
      </section>
      <section className={styles.example} aria-labelledby="lazy-gift">
        <h2 id="lazy-gift">개봉 후 내용 받기 · 수신 화면</h2>
        <p>열기 시나리오를 선택하고 요청 횟수와 안내 문구를 확인하세요.</p>
        <LazyExample />
      </section>
      <section id="report-example" className={styles.intro} tabIndex={-1}>
        <h2>신고 링크 연결 확인</h2>
        <p>개발용 연결 예시예요. 실제 수신 화면에서는 운영 연락처 안내 페이지의 주소를 전달해야 해요.</p>
      </section>
    </main>
  );
}
