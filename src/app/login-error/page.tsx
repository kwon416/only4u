import Link from "next/link";
import { WinterPage } from "@/components/winter/WinterBand";
import styles from "../not-found.module.css";

export default function LoginError() {
  return (
    <WinterPage>
      <main className={styles.page}>
        <h1>로그인을 마치지 못했어요</h1>
        <p>
          잠시 후 다시 시도해 주세요. 카카오톡 등 앱 안에서 열었다면 Safari나 Chrome 같은 기본 브라우저에서 다시
          열어 주세요.
        </p>
        <p>구글 계정을 연결하던 중이었다면, 그 구글 계정이 이미 다른 only4u 계정에 쓰이고 있을 수 있어요.</p>
        <Link className={styles.homeLink} href="/start">시작 화면으로 돌아가기</Link>
      </main>
    </WinterPage>
  );
}
