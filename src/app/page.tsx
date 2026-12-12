import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current-user";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import type { RenderGift } from "@/components/gift-renderer/types";
import { Snowfall } from "@/components/winter/Snowfall";
import { SnowToggle } from "@/components/winter/SnowToggle";
import { WinterLand, WinterSky } from "@/components/winter/WinterScene";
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
};

export default async function Home() {
  const user = await getCurrentUser();
  return (
    <main className={styles.homePage}>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <WinterSky />
        <Snowfall />
        <div className={styles.heroTop}>
          <span className={styles.wordmark}>only4u</span>
          <span className={styles.heroMark} aria-hidden="true">Merry Christmas</span>
        </div>
        <div className={styles.heroCopy}>
          <p className={styles.kicker} aria-hidden="true">only for you</p>
          <h1 id="hero-heading">크리스마스 마음을<br /> 한 사람에게</h1>
          <p>{description}</p>
        </div>
        <WinterLand className={styles.heroLand} />
        <div className={styles.heroActions}>
          <span />
          <Link className={styles.cta} href={user ? "/my" : "/start"} prefetch={false}>선물 만들기</Link>
          <SnowToggle />
        </div>
      </section>
      <div className={styles.home}>
        <section className={styles.sample} aria-labelledby="sample-heading">
          <h2 id="sample-heading">샘플 선물 열어보기</h2>
          <p>직접 그린 그림과 지어낸 이야기로 만든 샘플이에요.</p>
          <GiftRenderer gift={sampleGift} mode="recipient" />
        </section>
        <div className={styles.info}>
          <section className={styles.retention} aria-labelledby="steps-heading">
            <h2 id="steps-heading">선물 만드는 순서</h2>
            <ol className={styles.steps}>
              <li>사진을 고르고 편지를 써요.</li>
              <li>미리보기로 받는 화면을 확인해요.</li>
              <li>발행한 링크를 한 사람에게 전해요.</li>
            </ol>
          </section>
          <section className={styles.retention} aria-labelledby="retention-heading">
            <h2 id="retention-heading">선물 보관 기간</h2>
            <p>최초 발행일부터 구글 로그인으로 만든 선물은 30일, 로그인 없이 만든 선물은 7일 동안 열 수 있어요. 기간이 지나면 선물은 자동으로 사라져요.</p>
            <p>로그인 없이 만든 선물은 만들 때 사용한 브라우저에서만 수정하거나 삭제할 수 있어요.</p>
            <p>링크를 아는 사람은 누구나 선물을 열 수 있어요. 링크를 받은 사람은 다른 사람에게 전달할 수 있어요.</p>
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
