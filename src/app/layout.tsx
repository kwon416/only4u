import type { Metadata, Viewport } from "next";
import { Gowun_Batang } from "next/font/google";
import "./globals.css";
import { VisitAnalytics } from "@/components/analytics/VisitAnalytics";
import { Toaster } from "@/components/toast/Toaster";

// 제목·편지용 한글 명조. 휴대폰에는 한글 명조가 기본으로 없어 직접 싣는다.
// 빌드할 때 받아 이 사이트에서 함께 전달하므로(외부 요청 없음) 받는 사람 화면에도 외부 추적이 생기지 않는다.
// 한글 글꼴은 글자 범위별로 나뉘어 있어 화면에 쓰인 글자 묶음만 내려받는다.
const display = Gowun_Batang({ weight: ["400", "700"], subsets: ["latin"], display: "swap", preload: false, variable: "--font-gowun-batang" });

// 링크 미리보기에는 only4u 공통 제목만 사용한다. 개인 별명·사진·편지를 넣지 않는다.
export const metadata: Metadata = {
  title: "only4u",
  description: "사진과 편지로 만드는 크리스마스 카드",
  openGraph: {
    title: "only4u",
    description: "사진과 편지로 만드는 크리스마스 카드",
    type: "website",
    locale: "ko_KR",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={display.variable}>
      <body>{children}<Toaster /><VisitAnalytics /></body>
    </html>
  );
}
