# Design: only4u

고정된 디자인 시스템. 화면을 새로 만들거나 고칠 때 먼저 읽는다. 바꿀 때는 일부러 이 파일과 `src/app/tokens.css`를 함께 고친다.
제품 범위·테마 규칙은 CLAUDE.md가 우선한다(크리스마스 고정 테마 하나, 테마 선택 없음).

## System
- Genre: editorial (한 사람에게 보내는 크리스마스 편지)
- Shape: app screen. 소개·안내 화면도 같은 시스템을 쓴다
- Theme: brand. 소나무 초록, 눈빛 바탕(`--color-paper`, 차가운 흰색)과 상아색 편지 종이(`--color-paper-2`), 명조 제목, 금색·열매 장식. 소개·수신 표지는 눈 내리는 겨울 밤(2026-12-12 개편)
- Axes: light/roman-serif/chromatic-green · posture: 화면마다 기존 배치 유지(restyle, 2026-12-09)

## Tokens
`src/app/tokens.css`가 정본이다. 역할:
```css
:root {
  --color-paper: #f3f5f9;  --color-paper-2: #fffdf7;  --color-paper-3: #f1ece6;
  --color-ink: #2a2522;  --color-ink-2: #203e34;  --color-muted: #6b625c;  --color-muted-2: #53675e;
  --color-rule: #eadfd6;  --color-rule-2: #d7ded2;
  --color-accent: #174b3b;  --color-accent-ink: #fffdf7;  --color-accent-hover: #24644e;  --color-focus: #174b3b;
  --color-error: #a1160f;  --color-success: #1d5b33;
  --font-display: var(--font-gowun-batang), "AppleMyungjo", "Batang", Georgia, serif;  --font-body: system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;  --font-brand: Georgia, serif;
  --radius-card: 12px;  --radius-control: 8px;  --rule-hair: 1px;  --shadow-card: none;
}
```
간격(4px 단위), 글자 크기, 움직임 시간도 `tokens.css`에 있다.

## Rules
- 컴포넌트 CSS에 색·글꼴 값을 직접 쓰지 않는다. 순수 흰색(#fff)을 쓰지 않는다. 카드·입력 바탕은 `--color-paper-2`
- 빨강(`--color-error` 계열)은 오류·삭제·저장 실패에만. 주 버튼·링크·포커스는 `--color-accent`
- 제목(h1·h2)과 선물의 편지·힌트 본문은 `--font-display`(고운바탕, `src/app/layout.tsx`에서 next/font로 자체 호스팅. 휴대폰에 한글 명조가 기본으로 없어서 2026-12-13 도입), 본문·라벨·버튼은 `--font-body`, 로고 only4u는 `--font-brand`
- 앱 화면 제목 색은 모두 `--color-ink`(초록 제목을 쓰지 않는다)
- 라벨은 본문 글꼴로 한 단계 작게. 대문자 자간 라벨·이모지 아이콘·문구 속 대시(—, –)를 쓰지 않는다
- 간격·여백은 `--space-*`만 쓴다
- 장식(불빛·오너먼트·봉투와 카드·마을 그림)은 소개 히어로와 선물 화면에. 나머지 앱 화면(시작·내 카드·편집·공유·안내·오류)은 `WinterPage`: 눈 내리는 밤하늘 머리띠 위로 종이 시트가 올라오고, 입력·본문은 시트 안 종이색 그대로. 글과 사진을 가리지 않게
- 홈 링크는 `WinterPage` 머리띠 왼쪽 위의 only4u 로고 하나뿐이다. 화면 안에 따로 로고나 `홈` 링크를 두지 않는다
- 앱 화면(시트 안) 버튼은 모두 `--radius-control`. 소개 히어로·선물 표지의 주 버튼도 같은 모양이다(알약형 폐지, 2026-12-23)

## Winter night (소개 히어로·선물 표지)
- 선물을 연 뒤 장면(사진·편지·힌트)에도 표지의 밤하늘이 위쪽 띠(`nightHeader`)로 남는다. 진행은 표지를 뺀 차례를 점으로(지금은 금색 막대) 보여 주고 `장면` 같은 말은 쓰지 않는다
- 사진은 종이 가장자리까지 넓히고, 사진 장면 제목(`사진 1 / 2`)은 작은 본문 글자로 둔다
- 편지 장면은 렌더러가 받는 사람·보내는 사람 줄을 붙이지 않는다(제목 `○○의 편지`와 표지가 이미 말함). 본문은 명조 `--text-lg`, 줄간격 2
- 열린 힌트는 상자 자리에 큰 명조로 보여 준다(바탕 상자 없음)
- 컴포넌트: `src/components/winter/`. `WinterSky`(밤하늘·별, 뒤에 깔림) → `Snowfall`(눈 캔버스) → 글 → `WinterLand`(마을 그림, 흐름 안) → 눈 영역(`--color-snow`, 버튼 자리)
- 마을 그림은 글 아래 흐름 안에 둔다. 글자와 겹치지 않으므로 큰 글자·200% 확대에서도 대비가 유지된다
- 밤 위 글자는 `--color-night-ink`(본문 대비 9:1 이상), 보조 글은 `--color-night-muted`. 밤 위 포커스는 `--color-gold-2`
- `--color-ornament-red`는 장식 전용. 오류·삭제에는 계속 `--color-error`
- 바깥 바탕은 `--color-frost`, 밤 카드는 `--radius-frame`·`--shadow-frame`, 주 버튼은 앱 화면과 같은 모양(최대 16rem)
- 레퍼런스 작품의 그림·문구·로고를 옮기지 않는다. 그림은 직접 그린 SVG만

## Controls
- 정본은 `src/components/ui/button.module.css`. 화면 CSS는 `composes`로 가져오고 여백·정렬만 정한다. 모양 primary·secondary·danger(확인 단계 실행만 dangerFilled), 크기 기본 48px·`tall` 52px(화면의 주 동작)·`compact` 작은 글자(카드·막대 안). 굵기는 모두 600
- 아이콘은 글자로 대신하기 어려운 조작(사진 빼기 ✕, 순서 손잡이)과 뒤로 가기 화살표에만 쓴다
- 누르는 횟수: 화면을 옮기거나 확인을 더하기 전에 기존 단계로 할 수 있는지 먼저 본다. 고칠 것만 있는 재발행은 `수정 내용 반영하기` 한 번, 할 일이 하나뿐인 카드는 `더 보기` 없이 바로 보인다
- Primary: `--color-accent` 채움, `--color-accent-ink` 글자 · `--radius-control` · 최소 높이 `--control-height`(주 동작은 `--control-height-main`)
- Secondary: `--color-paper-2` 바탕, `--color-accent` 1px 테두리·글자 · 같은 모서리·높이
- Danger: `--color-error` 테두리·글자(확인 단계의 실행 버튼만 채움)
- 모든 버튼·링크: 기본, hover(hover 가능한 기기만), active, focus-visible(3px `--color-focus`), disabled, 진행 중 글자 바꿈

- 떠 있는 버튼: 휴대폰 작성 화면은 `카드 미리보기`, 미리보기는 `발행 전 확인`(발행 영역이 보이면 숨김). 이미 발행했고 확인할 것이 없으면 `수정 내용 반영하기`로 바뀌어 바로 반영한다
- 되돌릴 수 있는 삭제(사진 빼기)는 확인을 묻지 않고 토스트의 `되돌리기`(10초)로 돌린다. 누른 버튼이 사라지면 포커스를 다음 항목으로 옮긴다
- 포장마다 진행 막대 색은 `--wrap-progress`(막대 바탕과 3:1 이상)

## Motion
- Character: calm, 겨울 밤 연출만 조금 더. 동작 줄이기에서는 모두 즉시 끝나고 눈도 꺼진 채 시작한다
- 눈: 세 겹(먼·중간·가까운) 캔버스, 휴대폰 45개 안팎, 화면 밖·숨은 탭에서 멈춤, 첫 화면 뒤 한가할 때 시작. 켜고 끄는 버튼은 두지 않고 기기의 동작 줄이기만 따른다(2026-12-23)
- 카드 열기: 봉투에서 카드가 올라오는 380ms(최대 0.6초 대기) 뒤 장면 전환. 장면은 300ms 떠오르며 바뀐다. 힌트 공개 시 금색 반짝이 한 번
- 소개 히어로 글은 600ms 순서대로 떠오른다. 별·창 불빛은 천천히 깜박인다
- 연출은 두 종류만: 화면마다 한 번의 큰 순간(소개 히어로 등장, 카드 열림, 발행 직후 반짝이)과 사용자 동작에 대한 답(버튼 눌림 0.97, 사진 줄 추가, 힌트 공개, 확인 중 눈송이). 섹션마다 떠오르는 등장과 카드마다 hover 떠오름은 넣지 않는다(frontend-design 평가, 2026-12-12)
- 제목 위 장식 문구(영문 이탤릭 eyebrow 등)를 두지 않는다
- `transform`·`opacity`만 움직인다. `transition: all` 금지

## Exports
`src/app/tokens.css`(색·글꼴·간격), `src/app/base.css`(공통 기본 규칙). `src/app/globals.css`가 둘을 불러온다.
