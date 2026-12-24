import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import type { RenderGift } from "@/components/gift-renderer/types";
import { ArrowRight, StarMark } from "@/components/post/icons";
import { PostHeader, PostLabel } from "@/components/post/PostHeader";
import { HomeTopLink } from "./HomeTopLink";
import { StartGiftButton } from "./StartGiftButton";
import styles from "./(info)/info.module.css";

const description = "사진과 편지로 크리스마스 카드를 만들고 링크로 한 사람에게 전해요.";

export const metadata: Metadata = {
  title: "only4u",
  description,
  openGraph: { title: "only4u", description, type: "website", locale: "ko_KR" },
};

const sampleGift: RenderGift = {
  recipientName: "종이별",
  senderName: "겨울새",
  photos: [
    { id: "sample-street", src: "/sample/winter-street.webp", width: 664, height: 548, caption: "함께 걷던 겨울" },
    { id: "sample-bakery", src: "/sample/winter-bakery.webp", width: 1374, height: 1145, caption: "눈 내리던 날, 작은 빵집 앞에서" },
    { id: "sample-village", src: "/sample/snowy-window.svg", width: 960, height: 640, caption: "눈 내리는 마을" },
  ],
  letter: "창가에 작은 별을 걸어 뒀어. 어두워지면 마을의 불빛과 함께 빛날 거야.\n오늘 네 하루에도 작은 불빛 하나가 켜지길 바라.",
  giftHint: "별이 그려진 종이봉투 안을 열어 봐.",
  wrap: "snow-night",
};

export default function Home() {
  return (
    <main className={styles.homePage}>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <PostHeader right={<HomeTopLink className={styles.topLink} />} />
        <div className={styles.heroCopy}>
          <PostLabel>크리스마스 카드</PostLabel>
          <h1 id="hero-heading">한 사람에게,<br /> 크리스마스 편지</h1>
          <p>오래 간직하고 싶은 이야기를 한 통의 편지에.</p>
        </div>
        <div className={styles.heroArt}>
          <Image src="/post/sealed-letter.webp" alt="" width={672} height={664} priority unoptimized />
        </div>
        <div className={styles.heroActions}>
          {/* 로그인 확인은 브라우저에서 한다. 덕분에 이 화면은 정적으로 만들어 바로 전달된다. */}
          <StartGiftButton />
          <a className={styles.sampleLink} href="#sample-heading"><span>미리보기</span><ArrowRight /></a>
        </div>
        <p className={styles.postmark} aria-hidden="true"><StarMark />12월의 특별한 편지 · 제1224호<StarMark /></p>
      </section>
      <div className={styles.home}>
        <section className={styles.sample} aria-labelledby="sample-heading">
          <h2 id="sample-heading" tabIndex={-1}>이런 카드가 도착해요</h2>
          <GiftRenderer gift={sampleGift} mode="recipient" />
        </section>
        <div className={styles.info}>
          <section className={styles.retention} aria-labelledby="steps-heading">
            <h2 id="steps-heading">카드 만드는 순서</h2>
            <ol className={styles.steps}>
              <li>사진과 편지 쓰기</li>
              <li>미리보기 확인</li>
              <li>링크 보내기</li>
            </ol>
          </section>
          <section className={styles.retention} aria-labelledby="retention-heading">
            <h2 id="retention-heading">보관 기간</h2>
            <p>로그인 없이 7일, 구글로 저장하면 30일 동안 열려요.</p>
          </section>
        </div>
        <footer className={styles.footer} role="contentinfo">
          <Link href="/privacy">개인정보 안내</Link>
          <Link href="/report">신고·노출 중지 요청</Link>
        </footer>
      </div>
    </main>
  );
}
