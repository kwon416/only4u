# Design: only4u

고정된 디자인 시스템. 화면을 새로 만들거나 고칠 때 먼저 읽는다. 바꿀 때는 일부러 이 파일과 `src/app/tokens.css`를 함께 고친다.
제품 범위는 CLAUDE.md가 우선한다. 원본은 Figma ‘크리스마스 우체국’ 5개 화면(소개, 손편지 쓰기, 도착한 편지, 사진, 펼쳐진 손편지, 2026-12-23 적용)이다.

## System
- 컨셉: 크리스마스 우체국. 앱 화면은 오래된 종이 위의 우편 서식, 받는 화면은 초록 밤 위의 봉투와 편지지
- 한 가지 모습만 둔다. 기기의 다크 모드를 따라 색을 바꾸지 않는다(종이 질감·사진과 맞춘 색이라서)
- 문구는 Figma를 따르되 ‘선물’·‘마음’은 ‘카드’·‘편지’·‘이야기’로 바꾼다(CLAUDE.md). ‘우편’·‘우체국’도 화면에는 쓰지 않고 ‘편지’·‘카드’로 쓴다(2026-12-24). 이 문서의 우체국은 디자인 컨셉 이름이다

## Tokens
`src/app/tokens.css`가 정본이다. 종이 `--color-paper`, 편지지 `--color-paper-2`, 글 `--color-ink`(갈색), 제목 `--color-ink-2`(초록), 주 버튼·우편 표기 `--color-accent`(빨강), 받는 화면 `--color-night`·`--color-night-2`, 금박 `--color-gold`, 크림 `--color-gold-2`.
간격, 글자 크기, 움직임 시간도 여기에 있다.

## Type
- `--font-display` Noto Serif KR 600: 제목 · `--font-brand` Marck Script: only4u 로고 · `--font-numeral` Cormorant Garamond: 날짜 · `--font-hand` Nanum Pen Script: 별명, 사진 설명, 편지의 첫 줄과 서명
- 본문·라벨·버튼·편지 본문은 기기 글꼴(`--font-body`). 손글씨체는 긴 글에 쓰지 않는다
- 글꼴은 `src/app/layout.tsx`에서 next/font로 자체 호스팅한다

## 공통 틀 (`src/components/post/`)
- `PostHeader`: 왼쪽 `홈` 또는 `12.24`, 가운데 로고, 오른쪽 우편 분류, 아래 구분선. 소개 화면만 오른쪽이 로그인·내 카드 링크다
- `PostPage`: 앱 화면의 종이 틀과 안쪽 인쇄 테두리. 새 앱 화면은 이것으로 감싼다
- `Envelope`: 받는 화면의 봉투(봉인, 열린 덮개, 리본)
- 그림은 `public/post/`. 종이 질감은 이어 붙는 타일이다
- 앱 아이콘과 링크 미리보기 이미지는 같은 봉투·봉인 그림이다. `node scripts/generate-brand-images.mjs`로 만든다

## Rules
- 새 색이 여러 곳에 필요하면 토큰으로 만든다. 편지지·봉투 그림 안에서만 쓰는 종이 색은 해당 CSS에 둔다
- 오류·삭제·저장 실패는 `--color-error`와 문구를 함께 쓴다. 주 버튼도 빨강이라 색만으로 구분하지 않는다
- 간격·여백은 `--space-*`를 먼저 쓰고, Figma 치수가 필요한 받는 화면·편지지는 px를 쓴다
- 장식이 글과 사진을 가리지 않는다. 사진은 원본 비율로 보이고 폴라로이드 크기가 그에 맞춰 바뀐다
- 카드 디자인 3종은 배치가 같다. `snow-night`가 Figma 원본 색이고, `red-ribbon`은 버건디와 봉투 리본, `fireplace`는 갈색과 아래쪽 불빛이다

## Controls
- 정본은 `src/components/ui/button.module.css`. 화면 CSS는 `composes`로 가져오고 여백·정렬만 정한다. primary·secondary·danger(확인 단계 실행만 dangerFilled), 기본 48px, `tall`은 화면의 주 동작(안쪽 인쇄 테두리), `compact`는 카드·막대 안
- 받는 화면의 주 버튼은 크림색 종이, 보조 동작은 밑줄 글 링크다
- 아이콘은 Figma에 있는 우편·화살표·별·사진 추가와, 글자로 대신하기 어려운 조작(사진 빼기 ✕, 순서 손잡이)에만 쓴다
- 누르는 횟수: 화면을 옮기거나 확인을 더하기 전에 기존 단계로 할 수 있는지 먼저 본다. 고칠 것만 있는 재발행은 `수정 내용 반영하기` 한 번
- 떠 있는 버튼: 휴대폰 작성 화면은 `봉투 미리보기`(필수값이 비면 그 칸으로 이동), 미리보기는 `발행 전 확인`
- 되돌릴 수 있는 삭제(사진 빼기)는 묻지 않고 토스트의 `되돌리기`(10초)로 돌린다. 누른 버튼이 사라지면 포커스를 다음 항목으로 옮긴다
- 모든 버튼·링크: 기본, hover(가능한 기기만), active, focus-visible, disabled, 진행 중 글자

## Motion
- 봉투 열기: 봉인이 떨어지고 덮개가 접힌 뒤 폴라로이드가 봉투에서 올라온다. 편지지는 아래에서 펼쳐진다
- 눈·금빛 가루·불티는 캔버스로 가볍게. 화면 밖·숨은 탭에서 멈춘다. 끄는 버튼 없이 기기의 동작 줄이기를 따른다
- 동작 줄이기에서는 모두 정지 상태로 보이고 자동 넘김도 끈다
- `transform`·`opacity`만 움직인다. `transition: all` 금지

## Exports
`src/app/tokens.css`(색·글꼴·간격), `src/app/base.css`(공통 기본 규칙). `src/app/globals.css`가 둘을 불러온다.
