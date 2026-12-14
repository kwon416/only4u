import type { Metadata } from "next";
import Link from "next/link";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import type { RenderGift } from "@/components/gift-renderer/types";
import { Snowfall } from "@/components/winter/Snowfall";
import { SnowToggle } from "@/components/winter/SnowToggle";
import { WinterLand, WinterSky } from "@/components/winter/WinterScene";
import { HomeTopLink } from "./HomeTopLink";
import { StartGiftButton } from "./StartGiftButton";
import styles from "./(info)/info.module.css";

const description = "사진과 편지로 크리스마스 선물 페이지를 만들고 링크로 한 사람에게 전해요.";

export const metadata: Metadata = {
  title: "only4u",
  description,
  openGraph: { title: "only4u", description, type: "website", locale: "ko_KR" },
};

const sampleGift: RenderGift = {
  recipientName: "종이별",
  senderName: "겨울새",
  photos: [
    { id: "sample-village", src: "/sample/snowy-window.svg", width: 960, height: 640, caption: "종이로 오려 만든 듯한 눈 내리는 마을" },
    { id: "sample-tree", src: "/sample/window-tree.svg", width: 720, height: 900, caption: "별과 종이 장식을 매단 창가의 크리스마스트리" },
  ],
  letter: "창가에 작은 별을 걸어 뒀어. 어두워지면 마을의 불빛과 함께 빛날 거야.\n오늘 네 하루에도 작은 불빛 하나가 켜지길 바라.",
  giftHint: "별이 그려진 종이봉투 안을 열어 봐.",
  wrap: "snow-night",
};

export default function Home() {
  return (
    <main className={styles.homePage}>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <WinterSky />
        <Snowfall />
        <div className={styles.heroTop}>
          <span className={styles.wordmark}>only4u</span>
          <HomeTopLink className={styles.topLink} />
        </div>
        <div className={styles.heroCopy}>
          <h1 id="hero-heading">한 사람을 위한<br /> 크리스마스 선물</h1>
          <p>사진과 편지에 마음을 담아 링크로 전해요.</p>
        </div>
        <WinterLand className={styles.heroLand} />
        <div className={styles.heroActions}>
          <span />
          {/* 로그인 확인은 브라우저에서 한다. 덕분에 이 화면은 정적으로 만들어 바로 전달된다. */}
          <StartGiftButton />
          <SnowToggle />
          <a className={styles.sampleLink} href="#sample-heading">샘플 선물 열어보기 <span aria-hidden="true">↓</span></a>
        </div>
      </section>
      <div className={styles.home}>
        <section className={styles.sample} aria-labelledby="sample-heading">
          <h2 id="sample-heading" tabIndex={-1}>이런 선물이 도착해요</h2>
          <GiftRenderer gift={sampleGift} mode="recipient" />
        </section>
        <div className={styles.info}>
          <section className={styles.retention} aria-labelledby="steps-heading">
            <h2 id="steps-heading">선물 만드는 순서</h2>
            <ol className={styles.steps}>
              <li>사진과 편지 쓰기</li>
              <li>미리보기 확인</li>
              <li>링크 보내기</li>
            </ol>
          </section>
          <section className={styles.retention} aria-labelledby="retention-heading">
            <h2 id="retention-heading">보관 기간</h2>
            <p>로그인 없이 만든 링크는 7일, 구글로 저장하면 30일 동안 열리고 그 뒤 자동으로 지워져요.</p>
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
