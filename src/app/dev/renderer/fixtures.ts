import type { RenderGift, RenderPhoto } from "../../../components/gift-renderer/types.ts";

const segmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });
const paragraph = "눈송이에게\n\n이 편지는 화면을 확인하기 위해 만든 이야기야. 🎄 함께 접은 종이별이 창가에서 반짝이는 크리스마스를 상상해 봐. 따뜻한 차 한 잔과 고요한 겨울 오후를 선물하고 싶어. 긴 문장도 천천히 읽을 수 있도록 여백을 두었어. 👨‍👩‍👧‍👦\n\n다음 줄에도 마음을 담아 적어 볼게. 작은 웃음이 모여 포근한 하루가 되기를 바라.\n\n";

// UTF-16 코드 유닛 대신 사용자 인지 문자 2,000자. 이모지 조합도 분리하지 않는다.
export const longLetter = Array.from(segmenter.segment(paragraph.repeat(20)), ({ segment }) => segment).slice(0, 2000).join("");

const landscape: RenderPhoto = { id: "synthetic-1", src: "/dev/landscape.svg", width: 1200, height: 800, caption: "가로로 펼친 초록색 종이를 상상한 합성 사진이에요." };
const portrait: RenderPhoto = { id: "synthetic-2", src: "/dev/portrait.svg", width: 700, height: 1100, caption: "" };
const square: RenderPhoto = { id: "synthetic-3", src: "/dev/square.svg", width: 900, height: 900, caption: "네모난 붉은 종이를 상상한 합성 사진이에요." };

export const onePhotoGift: RenderGift = {
  recipientName: "눈송이", senderName: "솔방울", photos: [landscape],
  letter: "눈송이에게\n\n종이별이 반짝이는 크리스마스를 상상하며 이 편지를 써. 🎄\n오늘은 따뜻한 차와 함께 천천히 쉬어 가길 바라.\n\n솔방울이",
  giftHint: "초록색 종이로 감싼 상자를 찾아봐.\n작은 종이별을 붙여 두었어.",
  wrap: "snow-night",
};

export const sixPhotoGift: RenderGift = {
  ...onePhotoGift,
  photos: [landscape, portrait,
    { ...square, id: "synthetic-missing", src: "/dev/intentionally-missing.svg", caption: "불러오기 실패를 확인하기 위한 합성 사진이에요." },
    { ...square, id: "synthetic-4" },
    { ...portrait, id: "synthetic-5", caption: "세로 사진의 위아래가 잘리지 않는지 확인해요." },
    { ...landscape, id: "synthetic-6", caption: "여섯 번째 사진 다음에는 편지가 이어져요." }],
};

export const longLetterGift: RenderGift = { ...onePhotoGift, letter: longLetter, recipientName: "가나다라마바사아자차카타파하가나다라마바", senderName: "차분한겨울숲속의작은종이별친구솔방울님" };
export const noHintGift: RenderGift = { ...onePhotoGift, giftHint: "", letter: "줄바꿈과 일반 텍스트 확인\n\n<strong>이 문장은 태그 그대로 보여요.</strong>\n<script>이 문장도 실행되지 않고 글로 보여요.</script>\n\n힌트 없이 편지에서 끝나는 합성 선물이에요. 🎁" };
