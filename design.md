# Design: only4u

고정된 디자인 시스템. 화면을 새로 만들거나 고칠 때 먼저 읽는다. 바꿀 때는 일부러 이 파일과 `src/app/tokens.css`를 함께 고친다.
제품 범위·테마 규칙은 CLAUDE.md가 우선한다(크리스마스 고정 테마 하나, 테마 선택 없음).

## System
- Genre: editorial (한 사람에게 보내는 크리스마스 편지)
- Shape: app screen. 소개·안내 화면도 같은 시스템을 쓴다
- Theme: brand. 소나무 초록, 크림색 종이, 명조 제목, 금색·열매 장식(선물 화면에만)
- Axes: light/roman-serif/chromatic-green · posture: 화면마다 기존 배치 유지(restyle, 2026-12-09)

## Tokens
`src/app/tokens.css`가 정본이다. 역할:
```css
:root {
  --color-paper: #fbf7f2;  --color-paper-2: #fffdf7;  --color-paper-3: #f1ece6;
  --color-ink: #2a2522;  --color-ink-2: #203e34;  --color-muted: #6b625c;  --color-muted-2: #53675e;
  --color-rule: #eadfd6;  --color-rule-2: #d7ded2;
  --color-accent: #174b3b;  --color-accent-ink: #fffdf7;  --color-accent-hover: #24644e;  --color-focus: #174b3b;
  --color-error: #a1160f;  --color-success: #1d5b33;
  --font-display: "Batang", "AppleMyungjo", Georgia, serif;  --font-body: system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;  --font-brand: Georgia, serif;
  --radius-card: 12px;  --radius-control: 8px;  --rule-hair: 1px;  --shadow-card: none;
}
```
간격(4px 단위), 글자 크기, 움직임 시간도 `tokens.css`에 있다.

## Rules
- 컴포넌트 CSS에 색·글꼴 값을 직접 쓰지 않는다. 순수 흰색(#fff)을 쓰지 않는다. 카드·입력 바탕은 `--color-paper-2`
- 빨강(`--color-error` 계열)은 오류·삭제·저장 실패에만. 주 버튼·링크·포커스는 `--color-accent`
- 제목(h1·h2)은 `--font-display`, 본문·라벨·버튼은 `--font-body`, 로고 only4u는 `--font-brand`
- 라벨은 본문 글꼴로 한 단계 작게. 대문자 자간 라벨·이모지 아이콘·문구 속 대시(—, –)를 쓰지 않는다
- 간격·여백은 `--space-*`만 쓴다
- 장식(불빛·오너먼트·상자 그림)은 선물 화면에만, 글과 사진을 가리지 않게

## Controls
- Primary: `--color-accent` 채움, `--color-accent-ink` 글자 · `--radius-control` · 최소 높이 `--control-height`(주 동작은 `--control-height-main`)
- Secondary: `--color-paper-2` 바탕, `--color-accent` 1px 테두리·글자 · 같은 모서리·높이
- Danger: `--color-error` 테두리·글자(확인 단계의 실행 버튼만 채움)
- 모든 버튼·링크: 기본, hover(hover 가능한 기기만), active, focus-visible(3px `--color-focus`), disabled, 진행 중 글자 바꿈

## Motion
- Character: calm. 선물 열기 전환 300ms 하나, 장식 불빛 한 번. 동작 줄이기에서는 모두 즉시 끝난다
- `transform`·`opacity`만 움직인다. `transition: all` 금지

## Exports
`src/app/tokens.css`(색·글꼴·간격), `src/app/base.css`(공통 기본 규칙). `src/app/globals.css`가 둘을 불러온다.
