# only4u 개발 계획 (2026-12-03 작성)

목표: 크리스마스 전에 사용자가 선물을 만들고 보낼 수 있도록 **12/19(토)까지 vercel.app 주소로 오픈**한다.
12/20~12/24는 실사용 대응과 수정 기간으로 둔다.

## 현재 상태 (2026-12-03 작업 종료 시점)

| 영역 | 상태 |
|---|---|
| 기획·범위 | CLAUDE.md 확정 (구글 로그인 + 비로그인 7일, 무료 요금제, 백업 없음, vercel.app 주소) |
| 프로젝트 | Next.js 16.4.6 + Supabase SDK, 보안 헤더, 세션 갱신 proxy, OAuth 콜백 |
| 초안 검증 | 발행 검증기(인지 문자 기준) + 구조 검증기(스키마 동일, NFC 정규화) |
| DB | `init` 마이그레이션 Supabase 적용 완료. `owner_reads` 마이그레이션은 **미적용**. 로컬 시나리오 테스트 68개 통과 |
| Supabase 인증 | 구글 ✅ · 익명 ✅ · 이메일 꺼짐 ✅ · 수동 연결(manual linking) **확인 필요** |
| W1 시작 화면 | 완료. 구글 로그인(사용자 확인 ✅), 비로그인 시작(로컬에서 확인 ✅), 인앱 브라우저 안내, 계정 연결, 로그아웃 경고 |
| W2 초안 API | 코드 완료. 확인 ✅: 생성, 비로그인 두 번째 생성 차단(429), CSRF 403, 미로그인 401, no-store. **미확인**: 목록·조회·저장·충돌·삭제(`owner_reads` 적용 후) |
| X2 사진 처리 (Codex) | 코드·테스트 완료(`npm test` 통과). 통합(W4) 때 실제 휴대폰 사진으로 재확인 필요. `failOn: "warning"` 설정이 정상 사진을 거부하지 않는지 확인 |
| 단위 테스트 | 44개 통과 (초안·인증 감지·사진 처리) |

### 2026-12-07 갱신

- `owner_reads` 마이그레이션 적용, manual linking 켬(사용자 확인).
- **W2 로컬 확인 완료** (비로그인 세션, `npm run dev`, 실제 Supabase, 합성 문구만 사용)
  - 목록 200(빈 목록 → 생성 후 1건) · 생성 201 · 비로그인 두 번째 생성 429
  - 조회 200, `ETag: "1"`, `Cache-Control: private, no-store`, 초안 만료일 = 마지막 수정 + 7일
  - 저장 200(revision 1→2) · 같은 기준 revision으로 다시 저장 409(`currentRevision: 2`) · If-Match 없음 428 · 구조 위반 400 · 512KB 초과 413
  - 새로고침 후 조회: 줄바꿈·이모지 포함 편지와 별명이 그대로 복원
  - 없는/남의 선물 ID 조회 404. 서버 키로 다른 소유자 ID를 넣으면 `get_draft` 빈 결과, `save_draft`·`delete_gift` O4404
  - 공개 키(브라우저 키)로 함수·테이블 직접 호출 42501(권한 없음)
  - 삭제 204 → 조회·저장 404, 재삭제 204, 목록에서 사라짐, 삭제 후 새 선물 생성 201(활성 1개 제한)
- **W4 사진 업로드 코드 작성** (편집기 W3에서 `src/lib/upload/client.ts`의 `uploadPhoto`를 쓴다)
  - 흐름: `POST /api/assets`(업로드 자리 + 서명 업로드 URL, IP당 시간 300회) → 브라우저가 원본을 Storage에 직접 PUT(진행률) → `POST /api/assets/[id]/process`(X2로 재인코딩, `display/<gift>/<asset>.webp` 저장, 원본 즉시 삭제) → 편집기 미리보기는 `GET /api/assets/[id]/image`(소유자 확인 후 서버가 전달)
  - 재시도는 같은 파일로 새 업로드 자리를 만든다(처리 실패한 사진을 다시 처리하지 않음). 남은 업로드 자리·지우지 못한 원본은 W7이 정리
  - 마이그레이션 `20261207000000_asset_processing.sql`(처리 시작·완료·원본 삭제 기록·소유자 사진 조회·IP 요청 제한). DB 시나리오 97개 통과(신규 29). Supabase 적용 완료(12/7)
  - **로컬 실제 확인(12/7, 실제 Supabase, 코드로 만든 합성 이미지)**
    - 3000×2000 JPEG(544KB) → 서명 URL PUT 200(추가 헤더 불필요, 진행률 이벤트 발생) → 처리 200, 1600×1067 WebP(97KB) → 미리보기 200 `image/webp`·`no-store`
    - 같은 사진 다시 처리 409 · GIF를 JPEG로 속인 파일 `unsupported_type` · 잘린 JPEG `decode_failed` · 올리지 않고 처리 `upload_missing` · HEIC 선언 422 · 16MB 선언 413
    - Storage 직접: 16MB 본문 PUT 400(버킷 15MB 제한), `image/gif` 형식 PUT 400
    - 처리 후 원본 0개·표시용 1개, 거부된 사진도 원본 삭제 기록. 브라우저 키로 다운로드·목록 차단, 공개 URL 400
    - 사진을 넣은 초안 저장 200. 선물 삭제 후 미리보기 사진 404, 새 업로드 404
    - 서버 로그에 토큰·오류 없음
  - 남은 확인: 실제 휴대폰 사진(EXIF 방향·GPS, `failOn: "warning"`이 정상 사진을 거부하지 않는지)은 W3 편집기 연결 후 실기기로 확인. PUT 실패로 남은 `uploading` 자리 2개는 W7 정리 대상
- **X1 공용 렌더러 검토 완료** (`codex/x1-gift-renderer` `800139a`, main 미병합)
  - 범위 준수(15개 파일, types.ts·의존성 변경 없음). 단위 테스트 51개·lint·tsc·build 통과, 운영 빌드에서 `/dev/renderer` 404
  - 375px 화면에서 사진 6장 흐름 확인: 장면마다 제목 포커스, 진행 알림 1회, 실패 사진 재시도 후 다음으로 진행, 힌트 공개 시 내용으로 포커스, 가로 넘침 없음
  - 정리할 점: `public/dev/`의 합성 SVG와 `generate-images.mjs`가 운영에서도 200으로 열림 → X3에서 생성 스크립트를 `scripts/`로 옮김
  - W6 연결 시: 표지 이후에 편지·힌트를 받아 오려면 렌더러 계약 확장(`onOpen` 등)을 W6에서 결정한다
- Supabase Auth 요청 제한(12/7 확인, 기본값): 익명 로그인 IP당 시간 30회, 토큰 갱신 5분 30회, 로그인·가입 5분 30회.
  국내 이동통신망은 여러 사용자가 같은 공인 IP를 나눠 쓰므로(CGNAT), 오픈 후 익명 시작 429가 관찰되면 값을 올린다.
- 남은 시험 데이터: 익명 사용자 2명(12/2, 12/7), 선물 행 3개(12/2 active 1, 12/7 deleted 2). 소유자 FK가 `on delete restrict`라 선물 행이 남아 있는 동안 사용자를 지울 수 없다. 행 영구 삭제는 W7 정리 작업으로 처리하고, 그 뒤 익명 사용자를 지운다.

### 다음 작업 시작 전 할 일

1. Supabase SQL Editor에서 `supabase/migrations/20261203010000_owner_reads.sql` 실행
2. Authentication → Sign In / Providers → **Allow manual linking** 켜기
3. W2 남은 확인(목록·초안 저장·새로고침 복원·두 탭 충돌·삭제) 후 시험 데이터(익명 사용자 1명·선물 1개) 정리
4. Codex에 X1(공용 렌더러) 전달 — `main`에서 새 브랜치로 작업

## 기술 결정 (이번 계획에서 추가)

- **공유 링크 형식은 `https://<주소>/g#<토큰>`** 으로 한다. `#` 뒤는 서버로 전송되지 않으므로 Vercel 접근 로그·오류 수집에 토큰이 남지 않는다. 페이지는 토큰을 요청 본문(POST)으로 보내 수신 세션(HttpOnly 쿠키, 공개본 ID 고정, 최대 1시간)을 받고, 사진은 이 쿠키로 프록시 경로에서 받는다.
- 사진 처리 라이브러리는 **sharp**를 쓴다(Vercel Node 함수 지원). 이 외의 새 의존성은 추가 전에 합의한다.
- 정리 작업은 Vercel Cron(Hobby: 하루 1회)으로 돌린다. 삭제·만료의 즉시 차단은 DB 함수가 요청마다 확인하므로 cron에 의존하지 않는다.

## 작업 묶음과 담당

담당: **C** = Claude(통합·서버·보안 경로), **X** = Codex(경계가 분명한 독립 모듈).
두 담당은 서로의 파일을 수정하지 않는다. 계약 파일(`*/types.ts`)은 C가 관리한다.

| # | 작업 | 담당 | 파일 범위 | 선행 | 목표일 |
|---|---|---|---|---|---|
| W1 | 시작·로그인: 구글 로그인, 비로그인 시작(익명), 인앱 브라우저 감지 안내, 익명→구글 계정 연결, 로그아웃 | C | `src/app/(auth)/**`, `src/app/start/**`, `src/lib/auth/**` | — | 12/5 |
| W2 | 초안 API: 선물 생성·목록·초안 조회·저장(revision 충돌 409), 초안 문서 구조 검증기 | C | `src/app/api/gifts/**`, `src/lib/draft/**`, `src/lib/db/**` | — | 12/5 |
| X1 | **공용 렌더러**: 표지→사진→편지→힌트, 크리스마스 테마, 접근성 | X | `src/components/gift-renderer/**` (types.ts 제외), `src/app/dev/renderer/**` | — | 12/8 |
| X2 | **사진 처리 모듈**: 형식 판별·디코딩 제한·EXIF 제거·WebP 변환 | X | `src/lib/media/**` (types.ts 제외), `package.json`(sharp 추가만) | — | 12/6 |
| W3 | 편집기: 한 화면 입력, 자동 저장·저장 상태, 충돌 안내, 글자 수 표시, 미리보기(X1 사용) | C | `src/app/create/**`, `src/components/editor/**` | W1, W2, X1 | 12/10 |
| W4 | 사진 업로드: 서명 업로드 URL, 진행·실패·재시도, 처리 실행(X2 사용), 원본 즉시 삭제, 순서 이동·교체·삭제 | C | `src/app/api/assets/**`, `src/lib/upload/**` | W2, X2 | 12/10 |
| W5 | 발행·공유·내 선물: 발행 API(멱등 키), 공유 화면(복사·시스템 공유·접근 범위·만료일), 내 선물 목록·수정·삭제 | C | `src/app/api/gifts/[id]/publish/**`, `src/app/share/**`, `src/app/my/**` | W3, W4 | 12/12 |
| W6 | 수신: `/g` 페이지, 열기 API·수신 세션, 사진 프록시, 중립 오류 화면 | C | `src/app/g/**`, `src/app/api/view/**` | W5, X1 | 12/13 |
| X3 | **안내 페이지와 소개 샘플**: 소개 화면, 개인정보 안내, 신고·노출 중지 안내, 직접 그린 SVG 샘플 | X | `src/app/(info)/**`, `src/app/page.tsx`, `public/sample/**` | X1 | 12/12 |
| W7 | 정리 작업: 만료·삭제 선물과 미사용 사진 정리 cron, DB 정리 함수 + 테스트 | C | `src/app/api/cron/**`, `supabase/migrations/*_cleanup.sql`, `supabase/tests/**` | W4 | 12/14 |
| W8 | 배포: GitHub 연결, Vercel 환경변수·서울 리전·Cron, 구글 OAuth 운영 주소·프로덕션 전환 | C + 사용자 | `vercel.json` | W1~W7 | 12/15 |
| Q1 | 완료 기준 1~11 검증 기록 | C | `docs/qa/**` | W8 | 12/17 |
| Q2 | 실기기 검증: iPhone Safari, Android Chrome, 카카오톡 인앱(버전 기록) | 사용자 | — | W8 | 12/18 |

## 사용자가 직접 할 일

- Codex에 X1·X2를 맡기기 전에 지금까지 작업을 기준 커밋으로 남기고, Codex는 별도 브랜치에서 작업하게 한다.
- 12/12 전: 신고·삭제 요청용 운영 연락처(이메일) 확정 — 없으면 출시 차단.
- W8: GitHub 저장소 생성, Vercel Import, Google OAuth 동의 화면 프로덕션 전환.
- Q2: 실기기 3종 확인.

---

## Codex 작업 지시서

공통 규칙 (모든 작업에 적용)

- 먼저 `CLAUDE.md`를 끝까지 읽는다. 이번 버전 범위 밖 기능(테마 선택, 음악, 미니게임, 공유 버튼 추가 등)을 넣지 않는다.
- 지정된 파일 범위만 수정한다. `types.ts` 계약 파일은 수정하지 않는다. 계약이 부족하면 작업 보고에 제안만 적는다.
- 새 의존성은 지시서에 적힌 것만 추가한다.
- 실제 사람 사진·개인 사연을 쓰지 않는다. 테스트 이미지는 코드로 생성하고 문구는 합성한다.
- 화면 문구와 오류 메시지는 한국어로, 다음 행동을 알 수 있게 쓴다.
- 끝나기 전에 `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`가 통과해야 한다(빌드에는 `.env.example`의 더미 값을 환경변수로 넣어도 된다).
- 작업 보고: 바꾼 파일, 실행한 검증과 결과, 하지 못한 것을 구분해 적는다.

### X1. 공용 렌더러

- 계약: `src/components/gift-renderer/types.ts`의 `GiftRendererProps`를 받는 `GiftRenderer` 컴포넌트를 `src/components/gift-renderer/GiftRenderer.tsx`에서 내보낸다(클라이언트 컴포넌트).
- 장면 순서는 고정: 표지 → 사진(1~6장) → 편지 → 힌트(`giftHint`가 빈 문자열이면 생략).
  - 표지: 받는 사람·보내는 사람 별명과 자동 제목(예: “○○에게 온 크리스마스 선물”), **선물 열기** 버튼.
  - 사진: 한 장씩, **이전·다음** 버튼, 현재 번호(예: 2/6), 설명. 원본 비율 유지(`object-fit: contain`, 잘림 없음). 스와이프는 선택.
  - 편지: 일반 텍스트, 줄바꿈 유지(`white-space: pre-wrap`), 자동 타이핑 효과 없음. `dangerouslySetInnerHTML` 금지.
  - 힌트: 버튼을 눌러 공개.
- 사진 로딩 실패: “사진을 불러오지 못했어요. 글은 계속 볼 수 있어요.” + **다시 시도**(같은 주소에 재요청) + 다음으로 넘어가기.
- 대체 텍스트: 설명이 있으면 `사진 n/전체: 설명`, 없으면 `사진 n/전체`.
- 접근성: 모든 조작은 버튼(탭·클릭·Enter·Space). 장면이 바뀌면 장면 제목으로 포커스 이동, 진행 상태를 `aria-live="polite"`로 한 번만 알림. 버튼 최소 44×44px. 200% 확대·가로 화면·360px 폭에서 잘림 없음.
- 시각 효과: 크리스마스 분위기(눈·빛 등)는 CSS로 가볍게, `prefers-reduced-motion: reduce`이면 끈다. 효과가 꺼져도 모든 내용이 보여야 한다. 외부 폰트·이미지·스크립트를 불러오지 않는다.
- `mode="preview"`이면 화면 위에 “미리보기 — 아직 보내지 않았어요” 표시. `mode="recipient"`이고 `reportHref`가 있으면 하단에 “신고·노출 중지 요청” 링크.
- 다른 서비스의 그림·문구·연출을 따라 하지 않는다. 장식 그림은 직접 만든 CSS/SVG만.
- 확인용 페이지: `src/app/dev/renderer/page.tsx`에 합성 데이터로 1장·6장·긴 한글 편지(2,000자, 이모지·줄바꿈 포함)·힌트 없음 사례를 보여준다. 이 페이지는 `process.env.NODE_ENV === "production"`이면 `notFound()`를 반환한다.
- 합성 사진은 `data:` URL 대신 `public/dev/` 아래에 코드로 만든 단색 SVG를 쓰고, 실패 사례 확인용으로 없는 주소 1개를 포함한다.

### X2. 사진 처리 모듈

- 계약: `src/lib/media/types.ts`의 `ProcessPhoto` 타입을 구현한 `processPhoto`를 `src/lib/media/process.ts`에서 내보낸다. 서버 전용(`import "server-only"`는 테스트 실행을 막으므로 넣지 말고, 파일 상단 주석으로 서버 전용임을 적는다).
- 의존성: `sharp` 추가만 허용.
- 순서
  1. 15MB 초과면 `too_large`.
  2. 파일 앞부분 시그니처로 JPEG·PNG·WebP만 허용(확장자·선언된 MIME을 믿지 않음). HEIC·GIF·SVG·PDF·그 외는 `unsupported_type`. 애니메이션 WebP는 `unsupported_type`.
  3. 디코딩 전에 메타데이터로 픽셀 수를 확인하고 `maxPixels`(기본 4천만) 초과면 `too_many_pixels`. sharp의 `limitInputPixels`도 같은 값으로 설정한다.
  4. EXIF 방향 보정(`rotate()`), 긴 변 `maxEdge`(기본 1600px) 이하로 축소(확대 금지), sRGB 변환, WebP 품질 80 정도로 인코딩. 메타데이터(EXIF·GPS·ICC 외 정보)를 남기지 않는다.
  5. 결과가 320KB를 넘으면 품질을 단계적으로 낮춘다(하한 60). 그래도 넘으면 그대로 반환한다.
  6. 전체를 `timeoutMs`(기본 30초)로 제한해 넘으면 `timeout`. 손상 파일은 `decode_failed`. 예외를 밖으로 던지지 않는다.
- 로그 금지: 이미지 내용·파일명·EXIF 값을 `console`에 출력하지 않는다.
- 테스트 `src/lib/media/process.test.ts` (`node:test`, `npm test`로 실행되게): sharp로 생성한 이미지로
  - JPEG·PNG·WebP 정상 변환, 결과 WebP·긴 변 ≤1600·비율 유지
  - EXIF 방향 6 JPEG → 가로세로가 보정됨
  - GPS EXIF를 넣은 JPEG → 결과에 EXIF 없음(`sharp(result).metadata()`로 확인)
  - GIF·SVG 문자열·PDF 시그니처·임의 바이트 → `unsupported_type`
  - 잘린 JPEG → `decode_failed`
  - `maxPixels`를 작게 준 경우 → `too_many_pixels`
  - 15MB+1바이트 → `too_large`
- `npm test` 스크립트는 `node --experimental-strip-types`로 실행된다. 상대 import에는 `.ts` 확장자를 붙인다.

### X3. 안내 페이지와 소개 샘플 (X1 완료 후)

- 소개 화면(`src/app/page.tsx`): 서비스 한 줄 소개, X1 렌더러로 보여주는 샘플 선물(직접 그린 SVG 일러스트를 사진 자리에 사용, `public/sample/`), 보관 기간 안내(로그인 30일·비로그인 7일), **선물 만들기** 버튼은 `/start`로 연결(페이지는 Claude가 만든다).
- `src/app/(info)/privacy/page.tsx`: 한국어 개인정보 안내 초안. 수집 항목(구글 계정 이메일·이름 또는 익명 식별자, 사진, 글), 이용 목적(선물 제공만, AI 학습·홍보 미사용), 보관 기간, 삭제 방법, 처리 위탁(Supabase·Vercel·Google), 링크를 아는 사람은 열 수 있다는 점. 연락처는 `{{운영 연락처 미정}}`으로 표시하고 지어내지 않는다.
- `src/app/(info)/report/page.tsx`: 신고·노출 중지 요청 방법. 요청 시 적을 내용(링크, 사유), 신고자 정보가 제작자에게 전달되지 않음. 연락처는 같은 방식으로 비워 둔다.
- 개인 선물 내용을 샘플로 쓰지 않는다.
