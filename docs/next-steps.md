# 이어서 할 일 (2026-12-07 작업 종료 시점)

> 2026-12-14 추가: 선물 포장 3종·사진 스토리·마무리 연출 작업(설계 `docs/superpowers/specs/2026-12-14-gift-wrap-story-design.md`, 계획 `docs/superpowers/plans/2026-12-14-gift-wrap-story.md`).
> 배포 순서: ① 운영 Supabase에 `supabase/migrations/20261214000000_wrap_photos12.sql` 적용(사용자 승인) ② 적용 확인 ③ main 머지·배포 ④ 실기기에서 3종 수신 흐름 확인.

내일 작업은 이 문서에서 시작한다. 진행 기록은 `docs/dev-plan.md`, 검증 결과는 `docs/qa/`에 있다.

## 지금 상태

- 운영: https://only4u-nine.vercel.app (`main` 푸시 시 Vercel 자동 배포, 함수 리전 icn1, Supabase 서울)
- `main` = `claude/project-setup-local-b1f3db` (원격 기준 같은 커밋). 작업 W1~W8·Q1 완료, Codex X1~X6 병합 완료
- 운영 연락처 `bbbggg111@naver.com`, 개인정보 안내 시행일 2026-12-07 반영
- 정리 작업 cron 하루 2회(03:00·15:00 KST)
- 검증 기록
  - `docs/qa/completion.md` — 완료 기준 1~12 (12/12 실기기 확인 후 1~12 통과)
  - `docs/qa/ux-review.md` — iPhone 17 크기 UI/UX 점검 P1 7개·P2 11개
  - `docs/qa/smoke.md` — 자동 점검 실행법(운영 50단계 통과)
  - `docs/qa/device-checklist.md` — 실기기 점검표
- 사용자 실기기 1차: iPhone 17(iOS 최신)에서 제작·발행·링크 열기 정상
- 사용자 실기기 2차(12/12): device-checklist 전 항목 통과 보고(iPhone Safari·Android Chrome·양쪽 카카오톡 인앱). 버전 기록은 생략(12/13 결정)

## 내일 시작하는 방법

1. 최신 소스 받기(원래 작업 폴더 `C:\Users\RNB\Documents\vscode\only4u`는 `main`):
   ```powershell
   git -C C:\Users\RNB\Documents\vscode\only4u pull --ff-only origin main
   ```
2. `.env.local`은 저장소에 없다. 작업 폴더에 이미 있는 파일을 그대로 쓴다(새 폴더라면 `.env.example`을 보고 Supabase 대시보드 값으로 채운다).
3. 확인: `npm install` → `npm test` → `npm run dev` → `node scripts/smoke/run.mjs --base-url http://localhost:3000` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 환경변수 필요)

## 진행 순서

| 순서 | 담당 | 일 | 상태 |
| --- | --- | --- | --- |
| 1 | Codex | **X7 수정** — 휴대폰에서 저장 막대가 sticky가 아니게 된 문제, `.gitattributes` | 완료(`892cf59`) |
| 2 | Claude | X7 검토 → 병합 → 운영 반영 → `completion.md` 7·8 갱신 | 완료(12/8) |
| 3 | Codex | **X8** — UX P1 흐름·버그 7개 (아래 지시서 2) | 완료(`f36cd89`) |
| 4 | Claude | X8 검토·병합·운영 확인 | 완료(12/9) |
| 5 | Codex | **X9** — UX P2 시각·읽기 경험 11개(`docs/qa/ux-review.md` 8~18). 아래 지시서 3 | 완료(`bc20f45`, 12/9 병합) |
| 6 | Claude·Codex | **디자인 시스템 통일(Hallmark restyle)** — R0~R3 완료(12/9, X10 `f3323a5` 병합). Hallmark 전체 0 FAIL | 완료 |
| 7 | Codex | **X11** — 운영자 노출 중지 명령 + 사진 저장 공간 한도. 병합(`b94b3af`, 12/9) | 완료(12/9 운영 DB 적용, `status` 확인) |
| 8 | Codex | **X12** — restyle 후 회귀·접근성 점검과 작은 정리. 아래 지시서 6 | X14에 합침 |
| 9 | Codex | **X13** — 구글 로그인 운영 설정 점검·출시 점검표(`docs/qa/google-launch.md`). 아래 지시서 7 | 완료(`c0c60f5`, 12/12 병합) |
| 10 | Codex | **X14** — 앱 전체 QA·코드 리뷰(보고 전용, `docs/qa/x14-review.md`, PR 10 포함). 아래 지시서 8. X12 점검 범위 포함 | 완료(12/15 보고, P0 3·P1 4·P2 8·P3 2) |
| 11 | Codex | **X15** — 작성 중 입력 유실 P0 3건·사진 합계·만료일 표시. 지시서 9 | 완료(PR 12, 남은 사진 합계·만료일은 X19 PR 15) |
| 12 | Codex | **X16** — 만료 후 제작자 읽기 차단·정리 재시도·생성 원자화·스모크 기준. 지시서 10(마이그레이션, 운영 적용은 사용자 승인) | 완료(PR 13·14, 12/22 운영 적용) |
| 13 | Codex | **X17** — 받는 화면 가로 잘림·자동 넘김 멈춤·대비·우클릭. 지시서 11 | 완료(PR 12, 자동 넘김 멈춤은 12/15 결정으로 제외) |
| 14 | Codex | **X18** — X14 재점검과 PR 13 리뷰(보고 전용, `docs/qa/x18-recheck.md`) | 완료(12/21) |
| 15 | Codex | **X19** — X18에서 남은 항목 수정(사진 실측 합계·발행 만료일·삭제 대기열) | 완료(PR 15, 12/22 운영 적용) |
| — | 사용자 | 아이폰에서 써 보며 불편한 점 메모(X9에 반영) | 수시 |
| — | 사용자 | 카카오톡 확인: 미리보기 카드 → 경고 없이 열기 → 사진·편지·힌트 → 삭제 후 같은 링크 차단. Android Chrome도 한 번 | 완료(12/12) |
| — | 사용자 | Google OAuth 동의 화면 프로덕션 전환(지원 이메일 = 운영 이메일) | 완료(12/13, In production) |
| — | 사용자·Claude | X13 A7: 운영 Auth 사용자 정보에 프로필 사진 주소(`avatar_url`·`picture`)가 있는지 필드 유무만 확인 → 있으면 `/privacy` 수집 항목 보완 | 남음 |
| — | 사용자 | Vercel → Settings → Cron Jobs에 항목 2개인지 확인 | 남음 |

출시 차단 항목: 없음. 실기기 확인(12/12)·Google OAuth 프로덕션 전환(12/13) 완료. (운영 연락처는 12/7 `/report`·`/privacy`에 반영됨)

## 작업 원칙(요약)

- Codex는 `codex/x<n>-...` 브랜치에서 작업하고, 검토·병합·푸시·운영 반영은 Claude가 한다.
- Codex 보고를 받으면 Claude가 범위·코드·검사·브라우저로 직접 확인하고, 통과하면 병합 후 다음 지시서를, 실패하면 수정 지시서를 준다.
- 쿠키·토큰·공유 링크 값은 출력·스크린샷·문서에 남기지 않는다(공유 화면은 텍스트로만 확인).
- 합성 사진·문구만 쓴다. 시험 선물은 확인 후 삭제한다.

---

## 지시서 1: X7 수정

```text
X7 수정: 휴대폰에서 저장 상태 막대가 화면 밖으로 사라지는 문제

기준: codex/x7-layout-a11y 브랜치(ea878d0)에 이어서 커밋한다. CLAUDE.md와 docs/dev-plan.md의 공통 규칙을 다시 읽는다.

문제
ea878d0에서 편집기 상단 저장 막대(.top)를 (min-width: 26rem) and (min-height: 30rem)이고 오류 메시지(.statusMessage)가 없을 때만 sticky로 바꿨다.
대부분의 휴대폰은 폭이 360~414px(26rem=416px 미만)이라 주 사용 환경에서 막대가 항상 스크롤과 함께 사라진다.
편지를 쓰는 중 연결이 끊기면 '저장 실패'와 '다시 저장'이 화면 밖에 있어 알아채기 어렵다.
CLAUDE.md의 "저장 중 / 저장됨 / 저장 실패를 실제 결과에 맞게 표시"와 "연결이 끊기면 저장되지 않았음을 알린다"에 맞지 않는다.

고칠 내용
1. 저장 막대는 폭과 상관없이 sticky로 유지한다. 저장 실패·충돌·오류 메시지가 있을 때도 유지한다.
   - 예외는 높이가 매우 낮은 화면(예: max-height: 30rem, 가로 휴대폰·키보드가 올라온 Android) 하나다. 이때는 막대를 흐름에 두되,
     저장 실패·충돌이 생기면 사용자가 알 수 있는 방법을 하나 둔다. 예: 실패 상태일 때만 sticky를 유지하고 높이를 줄인 한 줄 표시.
     어떤 방법을 골랐는지와 이유를 보고서에 적는다.
2. 막대가 입력란·포커스를 가리던 원래 문제는 sticky를 끄는 대신 포커스 가능한 요소의 scroll-margin-block-start(막대 높이 + 여유)로 해결한다.
   막대 높이는 오류 메시지가 있어도 2줄 이내로 유지한다. 필요하면 메시지 글자 크기와 여백을 줄이거나 줄임표 없이 줄바꿈한다.
3. 320px·375px 세로, 667×375 가로, 375×406(키보드 가정), 320px 글자 200%에서 아래를 다시 확인한다.
   - 편지 입력란 위치까지 스크롤했을 때 저장 상태가 보이는지
   - 저장 실패를 흉내 냈을 때(오프라인) '저장 실패'와 '다시 저장'이 보이고 누를 수 있는지
   - Tab으로 이동할 때 포커스한 입력란이 막대에 가리지 않는지
4. Windows에서 npm run test:db가 CRLF 때문에 실패하는 문제: 저장소 루트에 .gitattributes를 추가해 *.sh와 supabase/**/*.sql을 eol=lf로 고정한다.
   scripts/test-db.sh의 내용은 바꾸지 않는다. 체크아웃을 다시 했을 때 그대로 실행되는지 확인한다.

수정 가능한 파일
- src/components/editor/editor.module.css
- src/components/editor/Editor.tsx (클래스명·aria 속성 추가만, 자동 저장 로직 변경 금지)
- docs/qa/layout-a11y.md (편집기 행과 결과 갱신)
- .gitattributes (새 파일)

수정 금지: src/lib/**, src/app/api/**, supabase/migrations/**, scripts/** 내용, 렌더러, 새 의존성

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build 통과
- Windows에서 npm run test:db를 변환 없이 실행해 통과
- node scripts/smoke/run.mjs --base-url http://localhost:3000 종료 코드 0
- 쿠키·토큰·공유 링크 값을 보고서나 출력에 남기지 않는다. 실제 사람 사진·사연을 쓰지 않는다

작업 보고
바꾼 파일, 고른 방식과 이유, 조건별 확인 결과(스크린샷 설명 가능), 실행한 검증과 결과, 확인하지 못한 것을 구분해 적는다. 최종 커밋 해시와 기준 커밋을 적는다.
```

## 지시서 2: X8 (X7 병합 후에 보낸다)

```text
X8. 흐름·버그 정리(UI/UX 점검 P1)

기준: X7 수정이 병합된 claude/project-setup-local-b1f3db 최신 커밋에서 codex/x8-ux-flow 브랜치를 만든다.
먼저 CLAUDE.md, docs/dev-plan.md의 공통 규칙, docs/qa/ux-review.md를 끝까지 읽는다. 이번 작업은 P1(1~7)만 한다. P2는 하지 않는다.

할 일
1. 시작 단계 줄이기
   - /start에서 '로그인 없이 시작하기'가 성공하면 바로 /my로 이동한다.
   - 구글 로그인 완료 후 돌아오는 기본 주소를 /my로 바꾼다(auth/callback의 기본 next).
   - 이미 세션이 있는 사람이 소개의 '선물 만들기'를 누르면 /my로 바로 간다(서버에서 세션 확인 또는 /start에서 즉시 이동).
   - 계정 상태 화면(/start의 로그인된 상태)은 /my의 '계정 · 로그인 상태' 링크로 계속 들어갈 수 있어야 한다.
   - 구글 계정 연결(manual linking) 흐름과 인앱 브라우저 안내는 바꾸지 않는다.
2. /start에서 익명 로그아웃을 확인하면 화면이 즉시 로그아웃 상태로 바뀐다.
3. /my에서 선물을 삭제하면 새로고침 없이 '새 선물 만들기' 버튼과 안내가 맞게 바뀐다(익명 1개 제한 반영).
4. 렌더러 사진 장면: 사진 틀을 사진 비율(width/height)에 맞추고 최대 높이를 화면 기준(예: 55svh)으로 제한한다.
   402×874, 375×667, 320×568에서 제목·사진·설명·이전/다음이 스크롤 없이 한 화면에 들어오는지 확인한다.
   원본 비율 유지(잘림 없음)와 레이아웃 흔들림 방지(width/height 지정)는 유지한다. 미리보기와 수신이 같은 코드를 쓴다.
5. 작성 화면에서 필수값이 빠진 채 '미리보기 보고 발행하기'를 누르면 작성 탭에 머물며 빠진 항목을 한 번에 알리고 첫 항목으로 포커스한다.
   필수값이 모두 있으면 지금처럼 미리보기로 간다. 발행 패널의 '발행하려면 먼저 확인해 주세요' 목록은 해당 입력으로 이동하는 링크(버튼)로 바꾼다.
6. 발행 검증 문구의 조사: src/lib/draft/validate.ts의 `${label}을(를)`를 라벨마다 맞는 조사로 바꾼다(받는 사람 별명을, 보내는 사람 별명을, 편지를, 사진을 등).
   서버 응답 코드·구조는 바꾸지 않는다. 관련 단위 테스트를 추가·수정한다.
7. 작성에서 미리보기로 넘어가면 맨 위(표지)부터 보이게 한다. 미리보기에서 작성으로 돌아올 때 위치는 지금처럼 둬도 된다.

수정 가능한 파일
- src/app/start/**, src/app/my/**, src/app/page.tsx(소개의 시작 버튼 목적지만), src/app/auth/callback/route.ts(기본 next만)
- src/components/editor/**(자동 저장 로직 autosave.ts는 바꾸지 않는다)
- src/components/gift-renderer/GiftRenderer.tsx, GiftRenderer.module.css (types.ts 계약 변경 금지)
- src/lib/draft/validate.ts와 그 테스트(문구만)
- docs/qa/ux-review.md(P1 항목에 처리 결과 표시)

수정 금지: src/app/api/**, supabase/**, scripts/smoke/**, src/lib/view/**, 렌더러 types.ts, 새 의존성

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build 통과, npm run test:db 통과
- node scripts/smoke/run.mjs --base-url http://localhost:3000 종료 코드 0
- 402×874에서 1~7을 직접 재현해 고쳐졌는지 확인하고, 처음 시작부터 작성 화면까지 누르는 횟수를 보고한다
- 동작 줄이기·키보드 흐름(X7 결과)이 깨지지 않았는지 확인한다
- 쿠키·토큰·공유 링크 값을 보고서·출력·스크린샷에 남기지 않는다. 합성 사진·문구만 쓴다

작업 보고
바꾼 파일, 항목별 처리 내용, 실행한 검증과 결과, 확인하지 못한 것을 구분해 적는다. 최종 커밋 해시와 기준 커밋을 적는다.
```

## 지시서 3: X9 (X8 병합 후 확정, 12/9)

초안 2026-12-09, 같은 날 X8 병합(`b193a25`) 뒤 확정. X8 검토에서 나온 작은 화면 미리보기 사진 크기를 4-보완으로 추가했다. 사용자 iPhone 메모는 아직 없다.

```text
X9. 시각·읽기 경험 다듬기(UI/UX 점검 P2)

기준: claude/project-setup-local-b1f3db 최신 커밋(X8 병합 b193a25 이후, origin/main과 같음)에서 codex/x9-ux-polish 브랜치를 만든다.
먼저 CLAUDE.md, AGENTS.md(특히 7번: 이 지시서가 OMX 자율 실행 지침보다 우선), docs/dev-plan.md의 공통 규칙, docs/qa/ux-review.md를 끝까지 읽는다. 이번 작업은 P2(8~18)만 한다.
테마 선택·새 장면·장면 재정렬·음악·꾸미기 설정·가입/만들기 유도는 넣지 않는다. 장면 순서는 표지 → 사진 → 편지 → 선택 힌트 그대로다.
미리보기와 수신은 계속 같은 렌더러(GiftRenderer)를 쓴다.

할 일 — 수신·미리보기(렌더러)
8. 표지
   - 표지가 한 화면을 채우게 한다(.cover 최소 높이를 svh 기준으로, 내용은 세로 가운데). iPhone 주소창에 버튼이 가리지 않아야 한다.
   - 표지일 때 오른쪽 위 진행 표시('표지' 글자)를 비운다. 연 뒤에는 지금처럼 'n / 전체 장면'.
   - '선물 열기'를 폭 넓은 큰 주 버튼으로(최소 높이 52px).
   - 열 때 0.3초 안팎의 짧은 전환(장식이 살짝 커지며 흐려짐 정도). 데이터를 받는 동안 재생해 기다림을 늘리지 않는다.
     prefers-reduced-motion이면 생략한다. 실패·재시도 흐름과 포커스 처리는 그대로 둔다.
9. 장면 전환 시 제목의 빨간 테두리: CSS의 `.title:focus`, `.hintText:focus` 규칙을 없애고 `:focus-visible`만 남긴다.
   제목·힌트로 포커스를 옮기는 동작은 유지한다(스크린리더가 읽어야 한다). 키보드로 넘길 때는 포커스 표시가 보여야 한다.
10. 편지 장면을 편지처럼
   - 본문 위에 `{받는 사람 별명}에게`, 본문 끝 오른쪽에 `— {보내는 사람 별명}`을 자동으로 붙인다.
     조사가 받침에 따라 바뀌는 끝맺음('루돌프가'/'민준이')은 쓰지 않는다(영문·이모지 별명에서 틀림).
   - 본문 줄 간격 1.8, 최대 폭 약 36em. 줄바꿈(pre-wrap)은 유지.
   - 편지지 줄무늬는 선택이다. 넣는다면 글자 200% 확대·긴 이모지 줄에서 줄과 글자가 어긋나지 않을 때만.
11. 힌트 장면: 힌트를 연 뒤에는 '선물 힌트 보기' 버튼을 없애고 힌트 글만 남긴다. 포커스는 지금처럼 힌트 글로 간다.
    상자 그림은 열린 모양으로 바꾸는 정도만 허용한다.
12. 마지막 장면
   - 마지막 장면 안에 끝맺음 문구(예: `메리 크리스마스, {받는 사람 별명}`)를 둔다. 기존 '마음을 담은 선물, 여기까지예요.' 작은 글씨는 없앤다.
   - 이동 영역의 '다음' 자리에 '처음부터 다시 보기'를 둔다. 누르면 첫 사진 장면으로 간다(서버에 다시 요청하지 않음). '이전'은 유지.
   - 만들기·가입 버튼이나 링크는 넣지 않는다.
15. 미리보기 자리 표시: mode가 preview이고 별명이 비어 있으면 '받는 사람', '보내는 사람'을 흐린 글자로 보여 준다.
    수신 모드는 바꾸지 않는다.
4-보완. 작은 화면 미리보기 사진 크기(X8 검토에서 발견): 320×568 미리보기에서 세로 사진이 약 68×120px로 작고 이전/다음 아래가 180px가량 빈다.
   GiftRenderer.module.css의 .photoPaper --photo-height 여유값(미리보기 25rem/28rem)을 실제 사진 설명 길이에 맞게 줄이거나 남는 높이를 쓰도록 조정한다.
   402×874, 375×667, 320×568에서 X8의 '스크롤 없이 한 화면' 결과(설명 80자 포함)는 유지한다.
- 9번 참고: X8부터 편집기가 미리보기로 넘어올 때 표지 제목(h2)에 포커스를 준다. 9번을 고치면 이때의 빨간 테두리도 사라져야 한다.
- 추가(접근성): 수신 화면에 화면에 보이지 않는 h1 `only4u 크리스마스 선물`을 하나 둔다(별명 넣지 않음). 장면 제목은 h2 유지.

할 일 — 작성·내 선물
13. 작성 사진 목록: 사진 한 장 행의 버튼 4개를 한 줄로(작은 화면에서는 아이콘+글자 대신 짧은 글자 버튼 가능, 누를 영역 44px 이상 유지),
    행 높이를 줄인다. 올리는 동안 썸네일은 선물 아이콘 대신 고른 사진의 로컬 미리보기(URL.createObjectURL, 끝나면 revoke)를 쓴다.
    로컬 미리보기는 서버로 보내지 않는다.
14. 작성 상단의 보관 기간·비로그인 안내 박스를 한두 줄 요약으로 줄인다. 자세한 내용(정확한 만료일, 같은 브라우저에서만 관리 가능)은 발행 영역에 이미 있으니 그대로 둔다.
    CLAUDE.md가 요구하는 '작성 화면과 발행 전에 알림'은 계속 지켜야 한다(요약 한 줄은 남긴다).
16. 편지 입력: '편지' 제목과 '편지 (필수)' 라벨 중복을 하나로 정리하고, 짧은 도움말(예: 함께한 순간, 고마운 마음, 하고 싶었던 말)을 입력란과 aria-describedby로 연결한다.
    주소·출입 비밀번호 같은 민감 정보를 쓰도록 유도하는 예시는 넣지 않는다.
18. 내 선물 빈 상태: 안내 문구와 '새 선물 만들기'를 한 덩어리로 보여 주고, 상단에 only4u(소개로 가는 링크)를 둔다.

할 일 — 전체
17. 색 통일
   - 앱 전체의 주 버튼·링크 강조·입력 포커스 색을 렌더러의 소나무 초록(#174b3b 계열)으로 통일한다.
   - src/app/globals.css의 --accent(빨강)를 주 색으로 쓰지 않는다. 빨강은 이름을 --danger로 바꿔 오류·삭제·저장 실패에만 쓴다.
   - 바꾼 뒤 글자/배경 대비 4.5:1 이상(큰 글자 3:1), 포커스 표시 3:1 이상을 확인해 보고서에 수치로 적는다.
   - 오류를 색만으로 알리지 않는다(문구는 지금처럼 유지).

수정 가능한 파일
- src/components/gift-renderer/GiftRenderer.tsx, GiftRenderer.module.css, scenes.ts(제목 문구 필요 시) 및 해당 테스트 (types.ts 계약 변경 금지)
- src/components/editor/**(자동 저장 로직 autosave.ts는 바꾸지 않는다)
- src/app/my/**, src/app/start/**, src/app/page.tsx, src/app/g/** (CSS·마크업만, 데이터 요청 로직 변경 금지)
- src/app/globals.css 및 각 화면의 *.module.css (색 변수 정리)
- docs/qa/ux-review.md(P2 항목에 처리 결과 표시)

수정 금지: src/app/api/**, src/lib/**(문구 외), supabase/**, scripts/smoke/**, 렌더러 types.ts, AGENTS.md, .codex/**, eslint.config.mjs, 새 의존성·새 글꼴 파일·외부 이미지

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db 통과
- node scripts/smoke/run.mjs --base-url http://localhost:3000 종료 코드 0
- 402×874, 375×667, 320×568에서 표지 → 사진(1장·6장) → 편지(긴 한글·이모지·줄바꿈) → 힌트(있음/없음) → 처음부터 다시 보기까지 확인
- 동작 줄이기 켬/끔, 키보드만으로 전체 흐름(포커스 표시가 키보드에서만 보이는지), 320px 글자 200%
- 미리보기와 수신 화면이 같은 모습인지(미리보기 띠·자리 표시만 다름)
- 쿠키·토큰·공유 링크 값을 보고서·출력·스크린샷에 남기지 않는다. 합성 사진·문구만 쓴다
- OMX의 autopilot·ralph·team·ultragoal 같은 반복 자율 모드는 쓰지 않는다

작업 보고
바꾼 파일, 항목별 처리 내용(8~18, 4-보완, h1), 색 대비 수치, 실행한 검증과 결과, 확인하지 못한 것을 구분해 적는다. 최종 커밋 해시와 기준 커밋을 적는다.
push·병합하지 않는다.
```

---

## 디자인 restyle 분업 계획 (러프, 2026-12-09)

사용자가 `/hallmark redesign`으로 전체 점검·재디자인을 요청했다. X9(Codex)와 같은 CSS를 건드리므로 **X9 병합 뒤, 사용자가 시작을 알려 주면** 진행한다.

### 점검 결과 요약 (12/9, X8 병합 시점 `b193a25`)
- 기록: `.hallmark/before.txt`·`before.json`(로컬 전용, 커밋하지 않음). 공개 화면 6개, 파일 36개
- FAIL 48(색·글꼴 값이 토큰 밖) 102곳, 7a(순수 #fff) 22곳, 19(문구 대시) 3곳, 30a(이모지 아이콘 🎁) 1곳, 34(html·body `overflow-x: clip` 없음) 1곳. REFLEX 24b(4px 단위 밖 간격) 25곳. WARN F3(제목 `text-wrap: balance` 없음) 4곳
- 판단: 소개·수신은 초록 종이·명조 제목으로 only4u다운 모습. 내 선물·시작·작성·공유는 흰 카드·빨간 버튼의 기본 템플릿이라 두 디자인이 섞여 보인다. 기능 고장은 없음
- 화면 렌더 점검(sloplint `--render`)은 `puppeteer-core`가 없어 못 돌림. 새 의존성은 넣지 않고 내장 브라우저로 화면 확인

### 방향
- 깊이: **restyle**(배치·문구·연결 유지, 시스템만 교체). full은 새 테마 추첨·화면 재구성이라 CLAUDE.md의 고정 테마·장면 순서 원칙과 맞지 않아 쓰지 않는다
- 브랜드 유지: 소나무 초록 `#174b3b`, 종이 `#fffdf7`, 잉크 `#203e34`, 열매 빨강 `#9d303c`, 명조 제목. `scaffold --brand --redesign restyle --scope app`
- 빨강은 `--danger`로 오류·삭제·저장 실패에만. 순수 흰색은 종이색 계열로
- 유지 대조: 링크 13·이벤트 처리 57(기록 기준). 끝나면 `sloplint --kept`로 빠진 것 0 확인
- 문구 대시 3곳은 다른 표기로 바꾸고 바뀐 줄을 전후로 기록(`privacy` 1, 렌더러 `미리보기 — 아직 보내지 않았어요`, dev 예시). X9의 편지 끝맺음 `— {보내는 사람}`도 같은 이유로 바꾼다(예: `{보내는 사람} 드림` 또는 `from. {보내는 사람}`, X9 검토 때 결정)

### 분업 (파일이 겹치지 않게)

| 단계 | 담당 | 할 일 | 파일 |
| --- | --- | --- | --- |
| R0 | Claude | X9 결과로 점검 기록 다시 만들기(`--before`). 토큰·기본 스타일 만들기: 색(브랜드·`--danger`·선·흐린 글자), 글꼴(제목 명조·본문 시스템), 4px 간격 단계, 모서리, 포커스 링. `globals.css`에 연결, `overflow-x: clip`. 시스템을 `design.md`로 고정 | `src/app/tokens.css`, `src/app/base.css`(새 파일), `src/app/globals.css`, `design.md` |
| R1 | Codex(X10) | 작성·시작·내 선물·공유 화면을 토큰으로 옮기기: 색·글꼴 값 직접 쓰기 없애기, `#fff` 없애기, 4px 간격, 버튼·입력 상태(기본·hover·active·focus-visible·disabled·오류)를 한 모양으로. 🎁 이모지를 작은 SVG로 | `src/components/editor/**`(autosave 제외), `src/app/start/**`, `src/app/my/**`, `src/app/create/**`, `src/app/share/**` CSS·마크업 |
| R2 | Claude | 브랜드가 처음 나온 화면 정리: 렌더러 내부 변수를 전역 토큰으로, 소개·안내·수신 안내·404·로그인 오류 화면 | `src/components/gift-renderer/*.module.css`, `src/app/(info)/**`, `src/app/g/**`, `src/app/not-found.*`, `src/app/login-error/**` |
| R3 | Claude | 병합 후 마감: `sloplint --kept`(빠진 링크·처리 0), lint·tsc·test·build·스모크, 402×874·375×667·320×568·글자 200%·동작 줄이기 화면 확인, 운영 배포·스모크, 결과 기록 | — |

- R1과 R2는 파일이 겹치지 않아 동시에 진행할 수 있다. R1은 R0(토큰 이름)이 먼저 푸시된 뒤 시작한다
- R1 지시서는 R0을 끝낸 뒤 토큰 이름을 확정해서 쓴다(지금 쓰지 않음)
- 범위 밖: 새 테마·화면 배치 변경·새 섹션·문구 추가·새 글꼴 파일·새 의존성

## 지시서 4: X10 (restyle R1, 12/9)

```text
X10. 작성·시작·내 선물·공유 화면을 디자인 토큰으로 옮기기(restyle R1)

기준: claude/project-setup-local-b1f3db 최신 커밋(R0 토큰 커밋 이후, origin/main과 같음)에서 codex/x10-restyle-app 브랜치를 만든다.
먼저 CLAUDE.md, AGENTS.md(7번: 이 지시서가 OMX 자율 실행 지침보다 우선), design.md, src/app/tokens.css, docs/next-steps.md의 '디자인 restyle 분업 계획'을 읽는다.
이번 작업은 restyle이다. 화면 배치·문구·순서·기능·id·aria·핸들러는 그대로 두고, 색·글꼴·간격·모서리·버튼 상태만 design.md 시스템으로 바꾼다.

할 일
1. 아래 파일의 CSS에서 색·글꼴 값을 직접 쓰지 않는다. 모두 tokens.css의 var(--color-*), var(--font-*)로.
   - 순수 흰색 #fff는 없앤다: 카드·입력·보조 버튼 바탕은 --color-paper-2, 주 버튼 글자는 --color-accent-ink
   - 테두리 #eadfd6·#cfc3b8·#bfb2a6·#d9cdc3 계열은 --color-rule(더 진한 테두리가 꼭 필요하면 임의 값을 쓰지 말고 필요한 곳과 이유를 보고서에 적는다)
   - 안내 바탕 #fff6e8 → --color-notice-soft, 오류 #a1160f·#fbe4e1·#efb7b0·#e2a59d → --color-error·--color-error-soft·--color-error-rule, 성공 #1d5b33·#e7f2ea → --color-success·--color-success-soft
   - 이전 변수 --bg·--fg·--muted·--primary·--danger·--radius는 새 토큰 이름으로 바꾼다(globals.css의 별칭은 Claude가 R3에서 지운다)
2. 간격·여백은 --space-*(4px 단위)만. 12px 14px처럼 단위 밖 값은 가까운 단계로.
3. 모서리: 카드·패널 --radius-card, 버튼·입력·탭 --radius-control. 버튼 높이 --control-height, 화면의 주 동작(새 선물 만들기, 미리보기 보고 발행하기, 발행하기 등)은 --control-height-main.
4. 버튼 모양을 design.md Controls 한 가지로 통일(주·보조·위험). 각 버튼에 hover(@media (hover: hover) 안), active, focus-visible, disabled 상태가 있어야 한다. transition: all 금지, 움직임은 transform·opacity만.
5. 제목: 화면 제목 h1과 섹션 제목 h2는 --font-display(명조), 굵기는 한 가지. 라벨·버튼·본문은 --font-body. 로고 only4u는 --font-brand.
6. 사진 목록의 빈 썸네일 이모지 🎁(PhotoList.tsx)를 장식용 인라인 SVG(aria-hidden, 색은 currentColor 또는 토큰)로 바꾼다. 새 의존성·외부 이미지 금지.

수정 가능한 파일
- src/components/editor/editor.module.css, src/components/editor/PhotoList.tsx(🎁 교체만)
- src/app/start/start.module.css, src/app/my/my.module.css(내 선물·공유 화면 공용), src/app/create/create.module.css
- 마크업은 클래스명 추가·교체만 허용(문구·순서·id·aria·핸들러 변경 금지)

수정 금지: src/app/tokens.css, src/app/base.css, src/app/globals.css, design.md(바꿔야 할 토큰이 있으면 보고서에 제안), 렌더러(src/components/gift-renderer/**), src/app/(info)/**, src/app/g/**, not-found·login-error, src/app/api/**, src/lib/**, supabase/**, scripts/**, autosave.ts, AGENTS.md, .codex/**, 새 의존성·글꼴 파일

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db 통과
- node scripts/smoke/run.mjs --base-url http://localhost:3000 종료 코드 0
- 수정한 CSS 파일에서 색 값(#…, rgb(…), 이름 색) 직접 사용 0건을 grep으로 확인해 보고(tokens.css 제외)
- 402×874, 375×667, 320×568에서 시작 → 내 선물 → 작성(사진 업로드 중·실패·충돌 안내 포함) → 미리보기 → 발행 → 공유 화면, 배치가 전과 같고 가로 넘침이 없는지
- 버튼 상태(hover·active·focus-visible·disabled)와 대비(글자 4.5:1 이상, 포커스 3:1 이상) 수치
- 쿠키·토큰·공유 링크 값을 보고서·출력·스크린샷에 남기지 않는다. 합성 사진·문구만 쓴다
- OMX의 autopilot·ralph·team·ultragoal 같은 반복 자율 모드는 쓰지 않는다

작업 보고
바꾼 파일, 항목별 처리, 남은 직접 색 값(0이 아니면 이유), 대비 수치, 실행한 검증과 결과, 확인하지 못한 것. 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```


---

## 지시서 5: X11 (운영자 노출 중지 명령 + 저장 공간 한도, 12/9)

```text
X11. 운영자 노출 중지 명령과 사진 저장 공간 한도 안내

기준: claude/project-setup-local-b1f3db 최신 커밋(origin/main과 같음, R3 4d85e71 이후)에서 codex/x11-ops-guard 브랜치를 만든다.
먼저 CLAUDE.md('신고와 운영자 중지', '인프라와 수익화'의 무료 요금제 제약, '개인정보와 최소 보안'), AGENTS.md(7번: 이 지시서가 OMX 자율 실행 지침보다 우선), supabase/migrations 전체(특히 init.sql의 moderate_gift·moderation_log·create_asset, cleanup.sql), src/app/api/assets/route.ts, src/lib/upload/messages.ts, src/lib/db/errors.ts, scripts/test-db.sh, docs/setup.md를 읽는다.

배경
- DB에는 moderate_gift(suspend·unsuspend·delete)와 감사 기록 moderation_log가 이미 있다. 운영자가 실행할 명령이 없다(출시 차단 항목).
- Supabase Free 저장소는 1GB다. 사용량을 볼 방법과, 한도에 가까우면 새 업로드를 막고 한국어로 안내하는 장치가 없다.

할 일 A. 운영자 명령 scripts/ops/moderate.mjs (새 의존성 없이 @supabase/supabase-js만)
1. 실행 형태
   node scripts/ops/moderate.mjs suspend|unsuspend|delete --reason "<사유>" --actor "<처리자>"
   node scripts/ops/moderate.mjs status
   - 대상 선물은 신고로 받은 공유 링크로 찾는다. 링크는 명령줄 인자로 받지 않는다(셸 기록에 남음). 표준 입력으로 한 줄 받는다(echo나 붙여넣기). 링크 전체 또는 토큰만 받아도 되게 한다.
   - --gift-id <uuid>로 직접 지정하는 경로도 둔다(관리 권한을 잃은 제작자의 삭제 요청 등).
   - 환경 변수는 .env.local과 같은 이름(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)을 읽는다. 없으면 한국어로 안내하고 종료 코드 2.
2. 새 마이그레이션 supabase/migrations/20261211000000_ops.sql
   - operator_find_gift(p_token text) → gift_id, status, is_published, expires_at만 돌려준다. 별명·편지·사진·토큰은 돌려주지 않는다.
   - photo_storage_usage() → bigint(바이트). 아래 B의 계산.
   - 두 함수 모두 set search_path = '', revoke execute ... from public, anon, authenticated, grant to service_role.
   - moderate_gift는 바꾸지 않는다. 바꿔야 할 이유가 있으면 보고서에 적는다.
3. 출력과 기록
   - 출력에는 선물 id 앞 8자리, 처리 전후 상태, 감사 기록 시각만 남긴다. 공유 링크·토큰·서비스 키·별명·편지는 출력·오류 메시지·파일 어디에도 남기지 않는다(오류 객체를 통째로 출력하지 않는다).
   - --reason(1~500자), --actor(1~100자)가 없거나 길이를 벗어나면 DB 호출 전에 막는다.
   - 실행 전 대상(id 앞 8자리, 현재 상태)과 동작을 보여 주고 y 입력을 받아야 진행한다. 자동화용 --yes 플래그를 둔다.
   - 이미 그 상태면(not_found_or_unchanged) 그렇다고 알리고 종료 코드 1.
4. 결과 확인: suspend 후 같은 링크의 수신 페이지와 미디어 요청이 개인 내용 없는 안내 화면·차단 응답이 되는지, unsuspend 후 다시 열리는지 확인한다(코드 경로가 이미 status = 'active'를 확인하는지 읽고, 빠진 곳이 있으면 고친다).
5. status 명령: 사진 저장 사용량(MB와 한도 대비 %), 활성 선물 수, 최근 7일 moderation_log 건수(사유 원문은 출력하지 않는다)를 보여 준다.

할 일 B. 사진 저장 공간 한도
1. 사용량 계산(photo_storage_usage): 아직 지우지 않은 원본(declared_bytes, original_deleted_at is null)과 표시용 사진(display_bytes, 아직 정리되지 않은 것)의 합. 정리 작업(cleanup.sql)이 어떤 열로 '지웠음'을 표시하는지 읽고 그 기준을 따른다. 실제 Storage 크기와 다를 수 있는 추정치임을 함수 주석과 보고서에 적는다.
2. 업로드 차단: POST /api/assets에서 create_asset 호출 전에 사용량을 확인한다. 한도는 환경 변수 PHOTO_STORAGE_LIMIT_BYTES(기본 900MB = 1GB의 90%, 여유분). 넘으면 새 사진 코드 storage_full로 503을 돌려준다.
   - 문구(messages.ts): "지금은 새 사진을 올릴 수 없어요. 서비스 저장 공간이 가득 찼어요. 작성한 글과 이미 올린 사진은 그대로 있어요." 다음 행동은 재시도가 아닌 안내(next 값은 기존 종류 중 맞는 것, 없으면 보고서에 제안).
   - 이미 올린 사진 처리·초안 저장·발행·수신은 막지 않는다. 글과 다른 사진 입력은 유지한다(기존 사진 실패 처리 경로를 그대로 쓴다).
   - 사용량 조회가 실패하면 업로드를 막지 않고 진행한다(가용성 우선). 오류는 개인정보 없이 한 줄만 로그.
3. 한도 근처 알림은 만들지 않는다(메일 서비스 없음). status 명령으로 확인하고, 80%를 넘으면 status 출력에 경고 한 줄.

할 일 C. 문서
- docs/setup.md에 '운영자 명령' 절: 실행 방법, 표준 입력으로 링크 넣는 법, 감사 기록 확인, 사용량 확인, PHOTO_STORAGE_LIMIT_BYTES 설명, egress(5GB)는 DB로 잴 수 없어 Supabase 대시보드에서 본다는 점.

수정 가능한 파일
- scripts/ops/**(새), supabase/migrations/20261211000000_ops.sql(새), supabase/tests/60_ops.sql(새), 필요하면 supabase/tests/00_supabase_stub.sql
- src/app/api/assets/route.ts, src/lib/upload/messages.ts(코드 추가), 관련 *.test.ts(새 또는 추가)
- 수신 차단에 빠진 곳이 있을 때만 src/app/g/**, src/app/api/view/**의 상태 확인 부분
- docs/setup.md

수정 금지: 기존 마이그레이션 파일, CSS·디자인 파일(tokens·base·globals·*.module.css·design.md), 렌더러, 편집기 컴포넌트(문구 표시는 기존 사진 실패 경로로), src/app/api/cron/**, AGENTS.md, .codex/**, package.json 의존성(스크립트 항목 추가도 하지 않는다), .env.local

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db 통과
- test:db 시나리오(60_ops.sql): operator_find_gift가 맞는 토큰·틀린 토큰·삭제된 선물에서 기대대로 동작, 반환 열에 개인 내용이 없음, photo_storage_usage가 원본 삭제·정리 전후로 줄어듦, anon·authenticated가 두 함수를 실행할 수 없음
- 단위 테스트: 링크/토큰 파싱(전체 링크, 토큰만, 공백·줄바꿈), reason·actor 검사, 한도 초과 시 storage_full 응답, 사용량 조회 실패 시 통과
- 로컬 개발 서버에서: 합성 선물 발행 → moderate.mjs suspend → 다른 브라우저(비로그인)에서 링크가 안내 화면·미디어 차단 → unsuspend → 다시 열림 → delete → 차단. 각 단계 종료 코드와 출력(id 앞 8자리만)을 보고
- PHOTO_STORAGE_LIMIT_BYTES를 아주 작게(예: 1) 두고 사진 추가 시 한국어 안내가 나오고 글·기존 사진이 그대로인지 확인한 뒤 원래대로 돌린다
- node scripts/smoke/run.mjs --base-url http://localhost:<포트> 종료 코드 0
- 운영 DB(Supabase 원격)에 마이그레이션을 적용하지 않는다. 운영 데이터로 명령을 실행하지 않는다. 적용은 Claude가 병합 후에 한다
- 쿠키·토큰·공유 링크·서비스 키 값을 보고서·출력·스크린샷에 남기지 않는다. 합성 사진·문구만 쓰고 시험 선물은 지운다
- OMX의 autopilot·ralph·team·ultragoal 같은 반복 자율 모드는 쓰지 않는다

작업 보고
바꾼 파일, 항목별 처리, 새 DB 함수와 권한, 사용량 계산 기준과 한계, 실행한 검증과 결과(종료 코드 포함), 확인하지 못한 것. 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```

---

## 지시서 6: X12 (restyle 후 회귀·접근성 점검과 작은 정리, 12/9)

```text
X12. restyle 이후 전체 화면 회귀·접근성 점검, 발견한 문제 수정, 작은 코드 정리

기준: claude/project-setup-local-b1f3db 최신 커밋(origin/main과 같음, 4ae2c12 이후)에서 codex/x12-a11y-regression 브랜치를 만든다.
먼저 CLAUDE.md(완료 기준 7·8), AGENTS.md(7번: 이 지시서가 OMX 자율 실행 지침보다 우선), design.md, src/app/tokens.css, docs/qa/completion.md(7·8), docs/qa/layout-a11y.md, docs/dev-plan.md의 restyle R0~R3·X11 기록을 읽는다.
배경: R0~R3에서 모든 화면의 색·글꼴·간격·버튼을 토큰으로 바꿨다. 데스크톱 모의 점검(7·8)은 restyle 전에 한 것이라 다시 확인해야 한다. 이번 작업은 점검과 그 결과로 드러난 문제의 최소 수정이다. 새 기능·문구 변경·디자인 변경은 하지 않는다.

할 일 A. 점검(모든 화면: 소개 /, 시작 /start, 내 선물 /my, 작성 /create/[id] + 미리보기, 공유 /share/[id], 수신 /g 표지→사진→편지→힌트→마지막, 수신 안내(잘못된 링크), /privacy, /report, 404, 로그인 오류)
1. 크기: 320×568, 375×667, 402×874, 가로 667×375, 그리고 402 폭에서 브라우저 확대 200%. 가로 넘침, 잘린 글자·버튼, 겹침, 고정 저장 막대가 입력·버튼을 가리는지.
2. 키보드만: Tab 순서가 화면 순서와 같은지, 모든 동작(선물 열기·이전·다음·힌트 보기·처음부터 다시 보기·사진 위/아래/바꾸기/빼기·발행·링크 복사·삭제 확인)이 Enter/Space로 되는지, 포커스 링이 항상 보이고 고정 막대에 가려지지 않는지(WCAG 2.4.11).
3. 대비: 화면별 본문·작은 글자·버튼 글자·비활성 버튼·링크·포커스 링·입력 테두리·오류/성공 안내의 대비 수치(글자 4.5:1, 큰 글자·UI 경계 3:1). R2 화면(렌더러·소개·안내·수신 안내·404)은 아직 수치가 없으니 반드시 포함.
4. 설정: prefers-reduced-motion(움직임 없이 모든 내용이 보이는지), forced-colors(Windows 고대비에서 버튼·입력 경계가 보이는지), 스크립트 없이 /g·/privacy·/report가 개인 내용 없이 안내를 보여 주는지.
5. 스크린리더 구조(자동 점검 가능한 범위): 제목 단계(h1 하나, 건너뜀 없음), 랜드마크, 버튼·링크 이름, 사진 대체 텍스트 규칙(`사진 n/전체: 설명`), 상태 알림(role=status·aria-live)이 저장 중/저장됨/저장 실패와 사진 처리에서 실제로 읽히는지. 실제 VoiceOver·TalkBack은 하지 않는다(실기기 항목).

할 일 B. 수정
- A에서 찾은 문제 중 CSS·마크업 속성(aria·class·tabIndex·순서 변경 없는 구조 보정)으로 고칠 수 있는 것은 고친다. 색은 tokens.css의 기존 토큰만 쓴다. 대비가 모자라 새 토큰이나 토큰 값 변경이 필요하면 고치지 말고 보고서에 제안한다.
- 문구·장면 순서·기능·핸들러·API는 바꾸지 않는다. 문구를 바꿔야 해결되는 문제는 보고서에 제안만.

할 일 C. 작은 정리
- src/app/api/assets/route.ts가 scripts/ops/storage-limit.mjs를 가져다 쓰는 것을 정리한다: 한도·사용량 파싱 함수를 src/lib/upload/storage-limit.ts로 옮기고 route.ts와 ops.test.ts가 그것을 쓰게 한다. scripts/ops/moderate.mjs는 Node로 바로 실행돼야 하므로 scripts/ops/storage-limit.mjs를 유지하되, 두 파일의 기본값(900_000_000)과 규칙이 같다는 단위 테스트를 하나 둔다. 동작은 바꾸지 않는다.
- docs/qa/completion.md 7·8을 이번 점검 결과로 갱신(날짜, 확인한 크기·설정, 남은 실기기 항목). 12번에 운영자 노출 중지 명령(X11) 확인 사실을 한 줄 추가.

수정 가능한 파일
- src/**/*.module.css, src/app/base.css(공통 포커스·forced-colors 보정만), 컴포넌트 tsx의 aria·class 속성(문구·핸들러 변경 금지)
- src/lib/upload/storage-limit.ts(새), src/app/api/assets/route.ts(import만), src/app/api/assets/ops.test.ts, 새 *.test.ts
- docs/qa/completion.md, docs/qa/layout-a11y.md

수정 금지: src/app/tokens.css, design.md, src/app/globals.css, 문구, src/lib/**(storage-limit.ts 제외), src/app/api/**(route.ts import 제외), supabase/**, scripts/**(테스트 대상 읽기만), AGENTS.md, .codex/**, package.json, 새 의존성(axe·puppeteer·playwright 등 설치 금지. 브라우저 개발자 도구나 직접 작성한 페이지 내 스크립트로 점검)

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db 통과
- node scripts/smoke/run.mjs --base-url http://localhost:<포트> 종료 코드 0
- Hallmark sloplint를 쓸 수 있으면 src/app src/components --genre editorial --scope app 결과 0 FAIL 유지(없으면 생략하고 보고서에 적기)
- 점검 표: 화면 × 크기·설정별 결과(통과/문제/수정함), 대비 수치 표, 키보드 순서 메모
- 쿠키·토큰·공유 링크 값을 보고서·출력·스크린샷에 남기지 않는다(공유 화면과 /g는 텍스트·구조로만 확인). 합성 사진·문구만 쓰고 시험 선물은 지운다
- OMX의 autopilot·ralph·team·ultragoal 같은 반복 자율 모드는 쓰지 않는다

작업 보고
점검 표, 찾은 문제와 처리(수정·제안), 바꾼 파일, 대비 수치, 실행한 검증과 결과, 확인하지 못한 것(실기기 항목 포함). 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```
## 지시서 7: X13 (구글 로그인 운영 설정 점검과 출시 전 확인 준비, 12/12)

```text
X13. 구글 로그인 운영 설정 점검, 실패 경로 확인, 출시 전 설정 점검표 정리

기준: claude/project-setup-local-b1f3db 최신 커밋(origin/main과 같음)에서 codex/x13-google-launch 브랜치를 만든다.
X12(codex/x12-a11y-regression)가 아직 병합되지 않았다면 365eaf9에서 시작한다. 이번 작업은 CSS·aria를 건드리지 않으므로 X12와 파일이 겹치지 않는다.
먼저 CLAUDE.md('구글 로그인과 비로그인 제작', '인프라와 수익화', 완료 기준 12), AGENTS.md(7번: 이 지시서가 OMX 자율 실행 지침보다 우선), docs/setup.md 1·2·3절,
src/app/start/**, src/app/auth/callback/route.ts, src/lib/safe-redirect.ts, src/lib/auth/in-app-browser.ts와 테스트, src/app/login-error/page.tsx, src/app/(info)/privacy/page.tsx를 읽는다.
배경: 출시 차단 항목 중 'Google OAuth 동의 화면 프로덕션 전환'이 남아 있다. 콘솔 설정은 사용자가 직접 하므로, 이번 작업은 코드가 운영 설정과 맞는지 확인하고, 사용자가 그대로 따라 할 수 있는 점검표를 만드는 것이다.
새 기능·문구 변경·디자인 변경은 하지 않는다.

할 일 A. 코드 점검(고칠 것이 있으면 최소 수정, 없으면 확인 결과만 기록)
1. 요청 범위: signInWithOAuth·linkIdentity가 scopes·queryParams로 추가 권한(연락처·드라이브 등)을 요청하지 않는지. Supabase 기본 범위(openid·email·profile)만 쓰는지 기록한다.
2. 돌아오는 주소: redirectTo가 window.location.origin + /auth/callback이다.
   - 운영(only4u-nine.vercel.app)과 localhost는 Supabase Redirect URLs에 있어야 하고, Vercel Preview 주소는 허용 목록에 없을 때 Site URL로 돌아간다는 점을 확인해 setup.md에 한 줄로 적는다.
   - 와일드카드(https://*-<팀>.vercel.app/**)를 허용 목록에 넣을지는 제안만 하고 넣지 않는다(다른 사람의 Preview 주소 허용 위험 검토 포함).
3. auth/callback
   - next 값이 safeNextPath를 거쳐 같은 출처 경로로만 이동하는지(//evil.com, /\evil.com, https://…, 인코딩된 값) 단위 테스트로 확인한다. 테스트가 이미 있으면 빠진 사례만 추가한다.
   - code 없음·교환 실패·사용자가 구글 화면에서 취소(error=access_denied)·이미 사용한 code일 때 모두 /login-error로 가고, 주소·로그에 code·오류 원문이 남지 않는지.
   - 계정 연결(linking) 쿠키가 성공·실패 모두에서 지워지는지. 실패 시 지워지지 않는다면 고친다.
4. 계정 연결(익명 → 구글)
   - 이미 다른 계정에 연결된 구글 계정으로 linkIdentity를 시도할 때(identity_already_exists) 사용자에게 보이는 결과를 확인한다. 기존 선물이 사라지거나 다른 계정으로 넘어가지 않아야 한다.
   - 문구가 부정확하면 고치지 말고 보고서에 제안 문구를 적는다(문구 변경은 Claude가 결정).
   - Supabase의 Manual linking 설정이 꺼져 있으면 어떤 오류가 나는지 기록한다(사용자 점검표 항목이 된다).
5. 인앱 브라우저
   - 카카오톡·네이버·인스타그램·페이스북·라인·안드로이드 웹뷰·iOS 일반 Safari·Android Chrome·데스크톱 Chrome의 실제 사용자 에이전트 예시로 detectInAppBrowser 테스트가 충분한지 확인하고 빠진 사례를 추가한다(iOS 카카오톡·Android 카카오톡 둘 다).
   - 인앱 브라우저에서 /start에 구글 버튼 대신(또는 함께) 외부 브라우저 안내와 '로그인 없이 시작하기'가 보이는지, 카카오톡의 외부 열기 링크(kakaotalk://web/openExternal)가 현재 주소를 넘기는지 확인한다.
   - 현재 주소에 공유 토큰(#…)이 들어갈 수 있는 화면에서 이 링크를 만들지 않는지 확인한다(/start 외에서 쓰지 않는지).
6. 로그인 오류 화면(/login-error): 개인 정보·오류 원문 없이 다음 행동(다시 시도, 로그인 없이 시작하기, 외부 브라우저 안내)을 알려 주는지. 없는 동작을 있는 것처럼 보여 주는 버튼이 없는지.
7. 개인정보 안내(/privacy)와 구글 동의 화면 요구 사항 대조: 구글에서 받는 항목(이메일·이름·프로필 사진 주소 중 실제 저장하는 것), 이용 목적, 보관·삭제 방법, 처리 위탁(Google 포함)이 적혀 있는지. 실제로 저장하지 않는 항목을 수집한다고 적었거나, 저장하는데 빠진 항목이 있으면 보고서에 적는다(문구는 고치지 않는다).
   - auth.users·DB에 구글 프로필 값이 어디까지 남는지(user_metadata 포함) 확인해 사실대로 기록한다.

할 일 B. 사용자 점검표 docs/qa/google-launch.md (새 파일)
사용자가 콘솔에서 그대로 따라 할 순서와 확인 결과 칸. 자격 증명·이메일 값은 적지 않고 '운영 이메일'처럼 이름으로만 쓴다.
1. Google Auth Platform
   - 브랜딩: 앱 이름 only4u, 지원 이메일 = 운영 이메일, 홈페이지·개인정보처리방침 주소(운영 주소의 / 와 /privacy), 승인된 도메인
   - 데이터 액세스: openid·userinfo.email·userinfo.profile만(그 외 범위가 있으면 삭제)
   - 대상(Audience): 게시 상태 '테스트' → '프로덕션 게시'. 기본 범위만 쓰면 민감 범위 심사는 없지만, 로고를 올리거나 앱 이름 표시를 위해 브랜드 확인을 요청하면 도메인 소유 확인이 필요할 수 있다는 점과, 로고는 지금 올리지 않는 기본안을 적는다
   - 클라이언트: 승인된 JavaScript 원본(localhost·운영 주소), 승인된 리디렉션 URI(Supabase 콜백) 확인
   - 동의 화면에 <project-ref>.supabase.co가 보이는 것은 무료 요금제에서 정상이며 맞춤 도메인은 출시 범위가 아님을 적는다
2. Supabase Authentication
   - Providers: Google 켬, Anonymous 켬, Email 끔
   - Manual linking(계정 연결) 켬 여부
   - URL Configuration: Site URL = 운영 주소, Redirect URLs = localhost·운영 주소의 /auth/callback
   - Rate Limits: 익명 로그인 IP당 제한 값 기록
3. Vercel: Cron Jobs 2개 등록, 환경 변수 4개(값은 적지 않음), 함수 리전 icn1
4. 전환 후 확인(사용자가 실기기에서)
   - 테스트 사용자로 등록하지 않은 구글 계정으로 운영 주소에서 로그인 → /my 도착
   - 구글 화면에서 취소 → /login-error 안내
   - 익명으로 선물 만든 뒤 구글 연결 → 같은 선물 유지, 발행본 만료일 그대로
   - 카카오톡 인앱에서 /start → 외부 브라우저 안내와 비로그인 시작이 보임
   - 각 항목에 확인 날짜·기기·OS·브라우저 버전 칸
5. 도메인 이전(only4u.page)은 출시 차단 항목이 아니며, 옮길 때 원본·리디렉션 URI·Supabase Redirect URLs를 함께 추가한다는 한 줄(CLAUDE.md 기준)

할 일 C. 기록
- docs/setup.md 2절 5번에 google-launch.md 링크, 1절에 Manual linking 확인 한 줄
- docs/qa/completion.md 12번에 이번 코드 점검 결과 한 줄(통과로 바꾸지 않는다. 프로덕션 전환과 실기기 확인은 사용자 항목으로 남긴다)

수정 가능한 파일
- src/app/auth/callback/route.ts(쿠키 정리·실패 경로 보정만), src/lib/safe-redirect.ts(보안 결함이 있을 때만)
- src/lib/auth/in-app-browser.test.ts, 새 *.test.ts
- src/app/start/StartActions.tsx(오류 처리 분기 보정만, 문구 변경 금지)
- docs/qa/google-launch.md(새), docs/setup.md, docs/qa/completion.md

수정 금지: 모든 *.css, 문구, src/app/api/**, src/lib/**(위 두 파일 제외), supabase/**, scripts/**, 렌더러, src/app/(info)/**, AGENTS.md, .codex/**, package.json, 새 의존성
Google Cloud·Supabase·Vercel 콘솔 설정은 바꾸지 않는다(읽기 권한이 있어도 변경은 사용자 몫). 운영 구글 계정으로 실제 로그인하지 않는다.

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db 통과
- node scripts/smoke/run.mjs --base-url http://localhost:<포트> 종료 코드 0
- 로컬에서 /auth/callback에 code 없음·가짜 code·error=access_denied·위험한 next 값으로 요청해 이동 위치 확인(응답 Location만 기록, 쿠키 값 기록 금지)
- 사용자 에이전트를 바꿔 /start를 열어 인앱 안내가 보이는지(카카오톡 iOS·Android, 일반 Safari·Chrome)
- 쿠키·토큰·공유 링크·인증 code·이메일 값을 보고서·출력·스크린샷에 남기지 않는다. 합성 사진·문구만 쓰고 시험 선물은 지운다
- OMX의 autopilot·ralph·team·ultragoal 같은 반복 자율 모드는 쓰지 않는다

작업 보고
항목별 점검 결과(A1~A7: 통과/수정함/제안), 바꾼 파일, 제안 문구, 실행한 검증과 결과, 사용자가 콘솔에서 해야 할 일 요약, 확인하지 못한 것. 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```

## 지시서 8: X14 (앱 전체 QA·코드 리뷰, 보고 전용, 12/14)

```text
X14. 운영 중인 앱 전체 QA와 코드 리뷰. 고치지 않고 찾아서 보고한다.

기준: PR 10이 main에 병합됐으면 origin/main 최신 커밋, 아직이면 PR 10 브랜치(origin/claude/project-thread-q3vpvz, 8ecec08 이후) 최신 커밋에서 codex/x14-qa-review 브랜치를 만든다.
보고서 맨 위에 어느 쪽을 기준으로 했는지와 커밋 해시를 적는다. 보고서 커밋 1개만 남긴다.
먼저 CLAUDE.md 전체, AGENTS.md(7번: 이 지시서가 OMX 자율 실행 지침보다 우선), docs/qa/completion.md, docs/qa/device-checklist.md, docs/qa/google-launch.md,
docs/superpowers/specs/2026-12-14-gift-wrap-story-design.md, supabase/migrations/** 를 읽는다.
배경: 12/13~14에 로그인 없이 먼저 만들기→구글로 저장(PR 7), 성능·작성 화면 정리(PR 8), 선물 포장 3종·사진 스토리·마무리 연출(PR 9)이 운영에 들어갔다.
그 뒤 전체를 한 번에 본 사람이 없다. 이번 작업은 출시 품질 기준으로 문제를 찾고 우선순위를 매겨 보고하는 것이다. 수정은 Claude가 따로 한다.
X12(미보고)의 점검 범위(크기·키보드·대비·동작 줄이기)도 이번에 함께 본다.

PR 10도 점검 대상이다(낮추지 않고 똑같은 기준으로 본다). PR 10의 CLAUDE.md 변경이 기준 규칙이다. 바뀐 것:
- 받는 화면: 사진 화면의 보이는 이전·일시정지·다음 버튼 제거(터치·스와이프로 넘김, 키보드·스크린리더용 숨은 버튼은 유지), 직접 넘겨도 항상 5초 자동 넘김(멈춤은 길게 누르기), 로고→소개 링크, 사진 틀 높이 고정(스크롤 움찔 해결)
- 작성 화면: 선물 만들기 왕복 1회로 단축(src/app/actions/create-gift.ts), 초안 7일·사진 형식 안내 문구 제거, 발행 전 빈 칸 빨간 테두리+첫 칸 포커스, 휴대폰 떠 있는 발행 버튼, 위로 스크롤 시 끌려 내려가던 버그 수정, 사진 업로드 스켈레톤, PC 좌우 분할(작성/미리보기)
PR 10 전용 확인:
- 버튼이 사라진 사진 화면을 키보드(←/→·스페이스)·스크린리더만으로 끝까지 넘길 수 있는지, 숨은 버튼이 Tab 순서·이름이 맞는지, 터치 왼쪽 1/3 이전·스와이프·길게 누르기 멈춤이 서로 오작동하지 않는지(세로 스크롤과 충돌 포함)
- 동작 줄이기에서 자동 넘김이 꺼지고 멈춤 수단 없이도 다 볼 수 있는지. 5초 자동 넘김이 WCAG 2.2.2(일시정지·정지·숨기기)를 만족하는지 판단해 적는다
- 선물 만들기 서버 액션: 중복 클릭·뒤로 가기·새로고침에서 선물이 여러 개 생기지 않는지, 익명 세션당 활성 1개 제한과 IP 요청 제한을 지키는지, GET으로 생성되는 경로가 남았는지
- 안내 문구를 지운 뒤에도 CLAUDE.md가 요구하는 고지(비로그인 짧은 보관 기간·같은 브라우저에서만 관리, 지원 사진 형식 안내)가 작성 화면과 발행 전에 남아 있는지
- 빨간 테두리 검증이 aria-invalid·오류 문구와 연결되는지, 떠 있는 발행 버튼이 소프트 키보드·200% 확대·가로에서 입력을 가리지 않는지, PC 분할에서 미리보기와 받는 화면이 같은 렌더러인지
- PR 10 이후 기준 브랜치에서 npm test가 통과하는지(story.test.ts 포함)
이미 알려진 것(다시 찾으면 '알려짐'으로 한 줄만): 지연 폭죽 타이머 정리, 편지 자동 진입 시 포커스, 사진 실패 시 편지로 건너뛰기, 일시정지 aria-pressed. /my?new=1 GET 생성은 PR 10에서 바뀌었을 수 있으니 다시 확인한다

할 일 A. 코드 리뷰 (읽기)
1. 권한·소유권: src/app/api/** 모든 route와 대응하는 DB 함수. 남의 선물·사진 ID, 만료·삭제·운영자 중지 상태, 익명→구글 이전(claim) 후 원래 익명 세션의 접근이 막히는지. anon·authenticated에 테이블·함수 권한이 없는지(revoke 누락).
2. 공개·수신: /api/view/cover·open·media. 표지 응답에 사진·편지·하나 더 전하는 말이 없는지, 1시간 고정, 삭제 직후 차단, 미디어 응답 캐시 헤더(공개 캐시 금지), 공유 토큰이 서버 로그·Referer·OG로 새지 않는지.
3. 입력 검증: 클라이언트·서버 양쪽 길이(사용자 인지 문자), 사진 1~12장·장당 15MB·합계 60MB, 포장 ID 허용 목록, 512KB 본문 413, revision 충돌 409, 중복 발행.
4. 사진 처리: 실제 형식 판별, 40MP·30초 제한, EXIF·GPS 제거, 재인코딩, 원본 24시간 내 삭제, 실패 시 다른 입력 보존.
5. 정리 작업: cron 2개가 만료·삭제·재발행으로 안 쓰는 사진·미완료 업로드·이전 토큰을 실제로 지우는지, 하루 실행 주기 안에 끝나는지, 요청 시점 차단이 cron에 기대지 않는지.
6. 보안 헤더·색인: Referrer-Policy, robots·sitemap에서 /g 제외, noindex, CSP 등 현재 상태. 외부 스크립트가 개인 페이지에 없는지.
7. 로그: console·오류 응답에 사진·편지·토큰·쿠키·이메일이 남는지.
8. 클라이언트 상태: 자동 저장(저장 중/저장됨/저장 실패가 실제 결과와 맞는지), 409 처리, 오프라인, 발행 전 대기 중 저장, 실패를 감춘 성공 표시.
9. 렌더러: 미리보기와 수신이 같은 코드인지, 포장 3종 공통 흐름(표지→사진→편지→마무리), 포장 없는 기존 선물=snow-night, 사용자 텍스트가 일반 텍스트로만 출력되는지, 타이머·이벤트 정리 누수.
10. 코드 품질: 죽은 코드, 중복, 타입 구멍(any·as 남용), 테스트 없는 핵심 분기. 취향 문제는 P3로만.

할 일 B. 동작 QA (로컬 next build + next start)
흐름: 소개 → 선물 만들기(익명, 왕복 1회) → 작성(휴대폰·PC 분할 둘 다) → 미리보기에서 포장 3종 전환 → 발행 → 링크 복사 → 다른 브라우저 프로필(쿠키 없음)에서 수신 끝까지 → 재발행 → 수정 반영 확인 → 삭제 → 같은 링크·사진 차단.
추가: 사진 1장·12장, 최대 길이(별명 20·편지 2,000·설명 80·하나 더 전하는 말 200, ZWJ 이모지·줄바꿈), 하나 더 전하는 말 없음, 미지원·손상·과대 파일, 두 탭 동시 저장, 발행 중복 클릭, 네트워크 끊김(개발자 도구 오프라인), 잘못된 링크·삭제된 링크 안내.
크기·설정: 320×568, 375×667, 402×874, 가로 667×375, 402 폭 200% 확대, 키보드만, prefers-reduced-motion(자동 넘김 끔·정지 장면), forced-colors.
구글 로그인 실제 진행은 하지 않는다(콜백 실패 경로만 로컬 요청으로 확인).

할 일 C. 보고서 docs/qa/x14-review.md (새 파일, 아래 형식)

  # X14 QA·리뷰 보고 (날짜, 기준 커밋)
  ## 요약
  P0 n · P1 n · P2 n · P3 n. 출시 차단 여부 한 줄. 가장 먼저 고칠 3개.
  ## 발견 목록
  | ID | 심각도 | 영역 | 제목 | 위치(파일:줄 또는 화면) | 겹침 |
  ## 상세 (ID별)
  - 현상 / 재현 절차 / 기대 동작(CLAUDE.md 근거 줄) / 원인 추정 / 수정 제안(코드 조각은 짧게) / 확인 방법(코드 읽기·로컬 재현·자동 검사)
  ## 확인한 것 (문제 없음)
  A1~A10, B 항목별 한 줄씩. "봤고 문제 없음"과 "못 봄"을 구분한다.
  ## 확인하지 못한 것
  실기기·운영 전용·구글 로그인 등과 이유.
  ## 실행한 검사
  명령과 결과(통과/실패, 테스트 수).

심각도 기준
- P0 출시 차단: 개인정보·공유 토큰 노출, 남의 선물 조회·수정·삭제, 삭제·만료 후 열람, 데이터 손실(저장됨인데 저장 안 됨 포함), 수신 흐름이 끝까지 안 됨
- P1 꼭 고침: CLAUDE.md 규칙 위반, 주요 흐름 오류(우회 가능), 정리 작업 누락, 실패를 감춘 표시, 키보드·스크린리더로 핵심 동작 불가
- P2 고치면 좋음: 사용성·접근성·대비·작은 화면 깨짐, 오류 문구 부족, 테스트 빈 곳
- P3 제안: 코드 정리·성능·취향
- 재현하지 못하고 코드로만 추정한 것은 제목 앞에 [추정]을 붙이고 한 단계 낮춘다

규칙
- 소스·설정·문서는 고치지 않는다. 새 파일은 docs/qa/x14-review.md 하나뿐이다(보고서용 점검 스크립트는 저장소에 넣지 않는다).
- 운영 주소(only4u-nine.vercel.app)에는 GET만 보낸다(헤더·robots·잘못된 링크 안내 확인). 운영에서 선물을 만들거나 지우지 않는다.
- 로컬 .env.local이 운영 Supabase를 가리키면 합성 데이터만 쓰고, 만든 시험 선물은 끝에 모두 삭제한 뒤 보고서에 '삭제함'을 적는다. SQL 직접 실행·마이그레이션 적용·scripts/ops/** 실행은 하지 않는다.
- Supabase·Vercel·Google 콘솔 설정을 바꾸지 않는다. 새 의존성을 설치하지 않는다.
- 쿠키·토큰·공유 링크·인증 code·이메일·.env 값을 보고서·출력·스크린샷에 남기지 않는다. 실제 사진·개인 사연을 쓰지 않는다.
- OMX의 autopilot·ralph·team·ultragoal 같은 반복 자율 모드는 쓰지 않는다.

검증(결과를 보고서에 적는다. 실패해도 고치지 말고 기록)
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db(Docker 없으면 '못 함')
- node scripts/smoke/run.mjs --base-url http://localhost:<포트>

작업 보고(채팅)
요약 줄(P0~P3 개수, 출시 차단 여부), 먼저 고칠 3개, 보고서 경로, 확인하지 못한 것, 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```

## 지시서 9: X15 (작성 중 입력 유실 P0 3건 + 사진 합계, 12/15)

```text
X15. X14 보고서의 P0 01·02·03과 P2 08·13 수정. 작성 화면에서 사용자가 쓴 내용이 말없이 사라지지 않게 한다.

기준: origin/main 최신 커밋(a1bec1b 이후)에서 codex/x15-editor-data-loss 브랜치를 만든다.
먼저 CLAUDE.md('초안과 미리보기', '충돌', 구현 원칙의 "저장되지 않은 상태의 저장됨 금지"), AGENTS.md(7번), docs/qa/x14-review.md(codex/x14-qa-review d171b7b) 01·02·03·08·13,
src/components/editor/**(Editor.tsx, model.ts, autosave.ts, api.ts, PhotoList.tsx, PublishPanel.tsx와 테스트), src/lib/draft/**를 읽는다.
기능·디자인·문구 톤은 바꾸지 않는다. 새 문구가 꼭 필요하면 짧은 한국어 한 문장으로 쓰고 보고서에 목록으로 적는다(Claude가 확정).

할 일
1. [01] 처리에 실패한 사진 줄의 설명·순서를 잃지 않는다.
   - assetId 없는 실패 줄이 있으면 상태를 '저장됨'으로 표시하지 않는다(예: "실패한 사진은 저장되지 않았어요" + 해당 줄 표시). 다른 글·정상 사진은 지금처럼 저장한다.
   - 새로고침으로 파일이 사라진 경우 CLAUDE.md대로 `사진 다시 선택`으로 남길 수 있으면 남기고, 불가능하면 실패 줄에는 설명 입력을 받지 않거나 저장 안 됨을 명확히 보인다. 어느 쪽을 골랐는지 보고서에 이유와 함께 적는다.
2. [02] 내부 링크 이동(← 내 선물, 로고 등 next/link·router.push) 전에 autosave.flush()를 기다린다.
   - 저장 성공: 그대로 이동. 실패·오프라인·업로드 중: 이동을 멈추고 "저장되지 않은 내용이 있어요" 안내와 [머무르기]/[그래도 나가기] 선택. 브라우저 뒤로 가기·탭 닫기는 기존 beforeunload를 유지한다.
   - dispose()가 대기 중 저장을 말없이 버리지 않게 한다(언마운트 시 dirty면 마지막 저장을 보내거나, 보낼 수 없으면 위 안내로 막는다).
3. [03] 다른 탭에서 삭제됐거나(gone) 세션이 끝난 뒤 저장 응답을 받으면 폼을 통째로 지우지 않는다.
   - 삭제는 그대로 존중한다(서버 자료 재생성·복원 금지). 화면에는 "이 선물은 삭제됐어요" 안내와 함께 지금 화면의 받는 사람·보내는 사람·편지·하나 더 전하는 말·사진 설명을 볼 수 있게 두고 기존 `내 글 복사하기`를 제공한다. 입력은 읽기 전용으로 바꾼다.
4. [08] 다시 연 초안에서 기존 사진 크기가 0으로 복원돼 합계 60MB 검사가 빠지는 문제.
   - 먼저 재현 또는 코드로 확정한다. 사실이면 저장된 사진의 실제 크기(원본 바이트)를 초안 응답에 실어 클라이언트 합계에 넣는다. 서버(업로드 예약 또는 발행 검증) 쪽 합계 검사가 빠져 있다면 수정은 하지 말고 보고서에 'X16으로 넘김'이라고 적는다(DB 함수 변경은 X16 범위).
5. [13] 발행 패널의 예정 만료일을 패널을 연 시각이 아니라 발행 직전(발행 버튼 누를 때) 기준으로 다시 계산해 보여 준다. 서버가 돌려준 실제 만료일과 다르면 서버 값을 보여 준다. 재발행은 기존 만료일 그대로.

수정 가능한 파일
- src/components/editor/**(css 포함, 레이아웃 변경 없이 안내 표시에 필요한 최소 스타일만), src/lib/draft/**, src/app/create/**
- src/app/api/gifts/[id]/draft/route.ts(사진 크기 응답 추가가 필요할 때만, 소유권 검사 변경 금지)
- 새 *.test.ts, docs/qa/x14-review.md(해당 ID에 '수정함 X15' 표시), docs/qa/completion.md 1·3·4번에 한 줄
수정 금지: supabase/**, src/components/gift-renderer/**, src/app/api/**(위 한 파일 제외), scripts/**, CLAUDE.md, AGENTS.md, .codex/**, package.json, 새 의존성

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db 통과(작업 폴더에서 npm ci 후 실행. 다른 폴더에 풀어서 하지 않는다)
- 단위 테스트: autosave flush/dispose 경로, 실패 사진 줄이 있을 때 상태 표시, gone 응답 시 입력 보존, 합계 계산(정확히 60MiB 통과·1바이트 초과 거부·삭제 후 합계)
- 로컬 브라우저 재현: X14 01·02·03 재현 절차를 그대로 다시 해서 이제 입력이 남는지, 결과를 보고서 표로
- 합성 사진·문구만 쓴다. 시험 선물은 앱 화면(또는 앱 API)으로 삭제한다. SQL·RPC를 직접 호출해 지우지 않는다
- 쿠키·토큰·공유 링크·이메일 값을 출력·보고서에 남기지 않는다. OMX 반복 자율 모드(autopilot·ralph·team·ultragoal) 금지

작업 보고
ID별 처리(수정함/넘김/재현 안 됨)와 방법, 새 문구 목록, 바꾼 파일, 검증 결과, 확인 못 한 것, 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```

## 지시서 10: X16 (서버 보관·정리·스모크, X15 뒤, 12/15)

```text
X16. X14 보고서의 P1 04·07, P2 09·10·12(+X15에서 넘긴 08 서버 부분) 수정.

기준: X15가 병합된 origin/main 최신 커밋에서 codex/x16-server-retention 브랜치를 만든다.
먼저 CLAUDE.md('개인정보와 최소 보안', '만료와 재발행', '인프라와 수익화'의 DB 함수 규칙), AGENTS.md, docs/qa/x14-review.md 04·07·08·09·10·12, supabase/migrations/**, src/lib/cleanup/**, src/app/api/**, src/app/my/**, scripts/smoke/**를 읽는다.

할 일
1. [04] 만료·운영자 중지된 선물은 제작자 API에서도 본문·사진을 새로 주지 않는다. 목록에는 '만료됨'과 삭제만 남긴다(CLAUDE.md: 만료된 선물은 삭제만).
   - get_draft·get_owner_asset 등 해당 함수를 새 마이그레이션(supabase/migrations/20261215000000_x16_owner_expiry.sql)에서 create or replace로 고친다. 기존 마이그레이션 파일은 고치지 않는다.
   - 중지 상태에서 제작자가 볼 수 있는 범위를 정하지 말고, 지금 동작을 보고서에 적고 제안만 한다(제품 결정).
2. [07] 정리 작업에서 파일 삭제가 실패해도 대상 경로를 잃지 않는다. 행 삭제는 파일 삭제 성공 뒤에, 실패분은 다음 실행에 다시 잡히게 한다. 부분 실패가 있으면 cron 응답·결과에 실패 수를 남긴다(경로·ID 원문은 로그에 남기지 않는다).
3. [12] 만료된 구글 저장(이전) 토큰 해시 행을 정기 정리에 넣는다. 유효 토큰은 건드리지 않는다.
4. [09] /my?new=1에서 GET 렌더 중 선물을 만드는 경로를 없앤다. PR 10의 서버 액션(src/app/actions/create-gift.ts) 방식으로 통일하고, '없으면 만들기'가 동시 요청에서도 1개만 만들도록 DB 함수에서 원자적으로 처리한다(익명 1개 제한과 같은 방식).
5. [08] 저장·발행 때 선택된 ready 사진의 원본 크기 합계 60MB를 서버에서 다시 검사한다(X15가 서버 부분을 넘긴 경우).
6. [10] 스모크 검사 기준을 고친다. 제작자 사진(/api/assets/.../image)의 `private, max-age=3600` + `Vary: Cookie`는 의도한 정책(PR 8 성능 개선)이다. 제작자 사진은 private이고 public·s-maxage가 없는지, 수신 사진(/api/view/media)은 no-store인지로 단언을 나눈다. 전체 스모크가 끝까지 통과해야 한다.
- 새 DB 함수·변경 함수마다 revoke execute ... from public, anon, authenticated와 npm run test:db 시나리오(만료·중지·삭제 fixture에서 본문·사진·썸네일 거부, 정리 재시도, 토큰 정리, 동시 생성 1개)를 추가한다.

수정 가능한 파일
- supabase/migrations/20261215000000_x16_owner_expiry.sql(새), supabase 테스트 시나리오, src/lib/cleanup/**, src/lib/draft/load.ts, src/app/api/**(해당 route만), src/app/my/**, src/app/actions/**, scripts/smoke/**, 새 *.test.ts, docs/qa/x14-review.md·completion.md·smoke.md
수정 금지: 기존 마이그레이션 파일, src/components/**, CLAUDE.md, AGENTS.md, .codex/**, package.json, 새 의존성
운영 Supabase에 마이그레이션을 적용하지 않는다(Claude가 사용자 승인 후 적용). 운영 DB에 SQL·RPC를 직접 실행하지 않는다.

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build, npm run test:db 통과
- node scripts/smoke/run.mjs --base-url http://localhost:<포트> 종료 코드 0(로컬이 운영 Supabase를 쓰면 새 마이그레이션이 없는 상태이므로, 마이그레이션 의존 단계가 실패하면 그 사실만 기록)
- runCleanup 가짜 저장소 실패 2회 실행 테스트로 07 재삭제 확인
- 합성 데이터만, 시험 선물은 앱 API로 삭제. 비밀값 출력 금지. OMX 반복 자율 모드 금지

작업 보고
ID별 처리, 마이그레이션 요약(함수 목록·권한), 운영 적용 순서 제안, 바꾼 파일, 검증 결과, 확인 못 한 것, 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```

## 지시서 11: X17 (받는 화면 접근성·조작, X16 뒤, 12/15)

```text
X17. X14 보고서의 P1 05·06, P2 11·14·15, P3 17 수정.

기준: X16이 병합된 origin/main 최신 커밋에서 codex/x17-viewer-a11y 브랜치를 만든다.
먼저 CLAUDE.md('선물 포장 3종', '수신과 삭제'), AGENTS.md, docs/qa/x14-review.md 05·06·11·14·15·17, src/components/gift-renderer/**, src/components/editor/PhotoList.tsx, src/app/tokens.css를 읽는다.
화면 모양은 바꾸지 않는다(보이는 버튼 추가 금지. PR 10에서 사용자가 버튼을 없애기로 결정했다).

할 일
1. [05] 가로(667×375 등)에서 사진 틀 밖으로 사진이 잘리지 않게 한다. grid 행·자식 min-height 0 등으로 고정 틀 안에 원본 비율 그대로(object-fit: contain) 맞춘다. 80자 설명이 사진을 가리지 않는지도 본다.
2. [06] 자동 넘김을 계속 멈출 수 있게 한다(WCAG 2.2.2). 방식(12/15 기본안, 화면 모양 그대로):
   - 키보드·스크린리더용 숨은 버튼에 '자동 넘김 멈추기/다시 켜기' 토글을 추가한다(aria-pressed, 화면에는 보이지 않다가 포커스 받으면 보임). 스페이스도 같은 토글로 동작한다(포커스가 다른 버튼에 있을 때는 그 버튼 실행).
   - 한 번 멈추면 직접 넘겨도 다시 켜기 전까지 멈춘 상태를 유지한다. 길게 누르는 동안 멈춤은 지금대로 둔다.
   - 동작 줄이기면 처음부터 꺼진 상태(지금과 같음).
3. [15] 마우스 오른쪽·가운데 클릭은 사진을 넘기지 않는다(기본 버튼·터치·펜만).
4. [14] 어두운 포장(눈 내리는 밤·벽난로)에서 로고 등 링크의 포커스 테두리 대비 3:1 이상. 기존 토큰만 쓰거나 이중 테두리로 해결하고, 새 토큰이 필요하면 제안만.
5. [11] 사진이 없어 발행이 막힐 때 사진 오류 문구에 id를 주고 사진 추가 버튼의 aria-describedby로 연결, 첫 오류 포커스가 사진일 때 그 버튼으로 간다.
6. [17] 스토리 조작 회귀 검사: 새 의존성 없이 할 수 있는 범위(순수 함수·이벤트 처리 분리 테스트)를 늘리고, 브라우저로만 확인 가능한 항목은 docs/qa/device-checklist.md에 체크 항목으로 추가한다.

수정 가능한 파일: src/components/gift-renderer/**(css 포함), src/components/editor/PhotoList.tsx·editor.module.css(11번만), 새 *.test.ts, docs/qa/x14-review.md·completion.md(7·8)·device-checklist.md
수정 금지: src/app/tokens.css, design.md, 문구(새 숨은 버튼 이름 제외), src/app/api/**, src/lib/**, supabase/**, CLAUDE.md, AGENTS.md, .codex/**, package.json, 새 의존성

검증
- npm run lint, npx tsc --noEmit, npm test, npm run build 통과
- 로컬 브라우저: 320×568, 375×667, 402×874, 667×375, 동작 줄이기, forced-colors에서 포장 3종 표지→사진(가로·세로·긴 설명)→편지→마무리. 키보드만으로 자동 넘김 멈춤 후 10초 이상 유지 확인
- 합성 데이터만, 시험 선물 앱으로 삭제, 비밀값 출력 금지, OMX 반복 자율 모드 금지

작업 보고
ID별 처리, 대비 수치, 바꾼 파일, 검증 결과, 확인 못 한 것(실기기·실제 스크린리더), 최종 커밋 해시와 기준 커밋.
push·병합하지 않는다.
```
