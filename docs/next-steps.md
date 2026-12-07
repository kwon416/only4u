# 이어서 할 일 (2026-12-07 작업 종료 시점)

내일 작업은 이 문서에서 시작한다. 진행 기록은 `docs/dev-plan.md`, 검증 결과는 `docs/qa/`에 있다.

## 지금 상태

- 운영: https://only4u-nine.vercel.app (`main` 푸시 시 Vercel 자동 배포, 함수 리전 icn1, Supabase 서울)
- `main` = `claude/project-setup-local-b1f3db` (원격 기준 같은 커밋). 작업 W1~W8·Q1 완료, Codex X1~X6 병합 완료
- 운영 연락처 `bbbggg111@naver.com`, 개인정보 안내 시행일 2026-12-07 반영
- 정리 작업 cron 하루 2회(03:00·15:00 KST)
- 검증 기록
  - `docs/qa/completion.md` — 완료 기준 1~12 (통과 1·2·4·5·9·10, 부분 3·8·11·12, 실기기 6, X7 대기 7)
  - `docs/qa/ux-review.md` — iPhone 17 크기 UI/UX 점검 P1 7개·P2 11개
  - `docs/qa/smoke.md` — 자동 점검 실행법(운영 50단계 통과)
  - `docs/qa/device-checklist.md` — 실기기 점검표
- 사용자 실기기 1차: iPhone 17(iOS 최신)에서 제작·발행·링크 열기 정상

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
| 1 | Codex | **X7 수정** — 휴대폰에서 저장 막대가 sticky가 아니게 된 문제, `.gitattributes` (아래 지시서) | 보내기 전 |
| 2 | Claude | X7(`codex/x7-layout-a11y`) 수정본 검토 → 병합 → 운영 반영 → `completion.md` 7·8 갱신 | 대기 |
| 3 | Codex | **X8** — UX P1 흐름·버그 7개 (아래 지시서). X7 병합 후 최신 커밋에서 시작 | 대기 |
| 4 | Claude | X8 검토·병합·운영 확인 | 대기 |
| 5 | Codex | **X9** — UX P2 시각·읽기 경험 11개(`docs/qa/ux-review.md` 8~18). 지시서는 X8 병합 후 Claude가 작성. 사용자 실기기 메모를 합친다 | 대기 |
| — | 사용자 | 아이폰에서 써 보며 불편한 점 메모(X9에 반영) | 수시 |
| — | 사용자 | 카카오톡 확인: 미리보기 카드 → 경고 없이 열기 → 사진·편지·힌트 → 삭제 후 같은 링크 차단. iOS·카카오톡 버전 기록. Android Chrome도 한 번 | 남음 |
| — | 사용자 | Google OAuth 동의 화면 프로덕션 전환(지원 이메일 = 운영 이메일) | 남음 |
| — | 사용자 | Vercel → Settings → Cron Jobs에 항목 2개인지 확인 | 남음 |

출시 차단 항목: 실기기 확인(카카오톡·Android), X7 수정 검토, Google OAuth 프로덕션 전환.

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
