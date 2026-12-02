import type { Metadata, Viewport } from "next";
import "./globals.css";

// 링크 미리보기에는 only4u 공통 제목만 사용한다. 개인 별명·사진·편지를 넣지 않는다.
export const metadata: Metadata = {
  title: "only4u",
  description: "사진과 편지로 만드는 크리스마스 선물",
  openGraph: {
    title: "only4u",
    description: "사진과 편지로 만드는 크리스마스 선물",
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
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
