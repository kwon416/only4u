import type { Metadata } from "next";
import { Recipient } from "./Recipient";

// 수신 페이지. 공유 비밀값은 주소의 # 뒤에 있어 서버로 오지 않으므로, 내용은 브라우저에서 받아 온다.
// 제목·링크 미리보기에는 별명·사진·편지를 넣지 않는다. 검색에서 제외한다(이것만으로 접근 통제가 되지는 않는다).
export const metadata: Metadata = {
  title: "only4u",
  description: "크리스마스 선물이 도착했어요.",
  robots: { index: false, follow: false, nocache: true },
  // openGraph를 여기서 다시 정의하면 공통 미리보기 이미지(src/app/opengraph-image.png)가 빠진다. 레이아웃의 공통 값을 그대로 쓴다.
};

export default function RecipientPage() {
  return <Recipient />;
}
