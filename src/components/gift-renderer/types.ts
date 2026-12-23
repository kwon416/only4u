// 편집기 미리보기와 수신 페이지가 함께 쓰는 렌더러의 입력 계약.
import type { WrapId } from "../../lib/draft/wrap.ts";
import type { Playback } from "./story.ts";

// 이 파일은 Claude(통합 담당)가 관리한다. 바꿔야 하면 먼저 합의한다.

export type RenderPhoto = {
  /** 초안 문서의 사진 항목 id */
  id: string;
  /** 표시용 이미지 주소. 서버 프록시 경로이며 렌더러는 형식을 가정하지 않는다. */
  src: string;
  /** 원본 비율 유지에 쓰는 처리 후 크기(px) */
  width: number;
  height: number;
  /** 사진 설명(빈 문자열 가능, 최대 80자) */
  caption: string;
};

export type RenderGift = {
  recipientName: string;
  senderName: string;
  /** 1~12장, 표시 순서대로 */
  photos: RenderPhoto[];
  /** 일반 텍스트, 줄바꿈 유지. HTML로 해석하지 않는다. */
  letter: string;
  /** 하나 더 전하는 말(빈 문자열 가능). 마무리 장면에 바로 보인다. */
  giftHint: string;
  /** 카드 디자인(테마+마무리 연출) */
  wrap: WrapId;
};

export type GiftRendererProps = {
  gift: RenderGift;
  /** preview: 편집기 미리보기(“미리보기” 표시), recipient: 실제 수신 화면 */
  mode: "preview" | "recipient";
  /** 수신 화면 하단 “신고·노출 중지 요청” 링크. recipient 모드에서만 표시한다. */
  reportHref?: string;
  /** 사진 자동 넘김. 기본값 auto. still이면 자동 넘김 없이 지금 막대를 채워 보여 준다. */
  playback?: Playback;
  /** PC 편집 화면처럼 좁은 칸 안에 넣을 때. 표지를 낮춰 '선물 열기'까지 한눈에 보이게 한다. */
  embedded?: boolean;
};

// ---------------------------------------------------------------------------
// 수신 화면(W6)용: 표지는 별명만으로 그리고, 사진·편지·힌트는 “카드 열기”를 누른 뒤에 받아 온다.
// ---------------------------------------------------------------------------

/** 표지에 보여 줄 수 있는 정보. 사진·편지·힌트는 넣지 않는다. */
export type RenderCover = {
  recipientName: string;
  senderName: string;
  /** 카드 디자인. 개인 내용이 아니라 표지부터 쓴다. */
  wrap: WrapId;
};

/** loadGift 결과. 실패 message는 그대로 화면에 보여 줄 한국어 안내다(내부 세부 없음). */
export type LoadGiftResult =
  | { ok: true; gift: RenderGift }
  | { ok: false; message: string; retryable: boolean };

export type LazyGiftRendererProps = {
  mode: "recipient";
  cover: RenderCover;
  /** “카드 열기”를 누를 때 처음 호출한다. 성공하기 전에는 다시 누를 때만 다시 호출한다. */
  loadGift: () => Promise<LoadGiftResult>;
  /** 수신 화면 하단 “신고·노출 중지 요청” 링크 */
  reportHref?: string;
};
