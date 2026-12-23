import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Marck_Script, Nanum_Pen_Script, Noto_Serif_KR } from "next/font/google";
import "./globals.css";
import { VisitAnalytics } from "@/components/analytics/VisitAnalytics";
import { Toaster } from "@/components/toast/Toaster";

// 우체국 디자인의 글꼴: 제목(명조), 로고, 날짜 숫자, 손글씨. 휴대폰에 기본으로 없어 직접 싣는다. 본문 고딕은 기기 글꼴을 쓴다.
// 빌드할 때 받아 이 사이트에서 함께 전달하므로(외부 요청 없음) 받는 사람 화면에도 외부 추적이 생기지 않는다.
// 한글 글꼴은 글자 범위별로 나뉘어 있어 화면에 쓰인 글자 묶음만 내려받는다.
const display = Noto_Serif_KR({ weight: "600", subsets: ["latin"], display: "swap", preload: false, variable: "--font-noto-serif-kr" });
const brand = Marck_Script({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-marck-script" });
const numeral = Cormorant_Garamond({ weight: "600", subsets: ["latin"], display: "swap", preload: false, variable: "--font-cormorant" });
const hand = Nanum_Pen_Script({ weight: "400", subsets: ["latin"], display: "swap", preload: false, variable: "--font-nanum-pen" });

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
    <html lang="ko" className={[display, brand, numeral, hand].map((font) => font.variable).join(" ")}>
      <body>{children}<Toaster /><VisitAnalytics /></body>
    </html>
  );
}
