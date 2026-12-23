# 개발 환경 준비

계정은 이미 있다고 가정한다(Vercel·Supabase는 GitHub 계정으로 가입). 모든 키는 저장소에 커밋하지 않는다.

## 1. Supabase 프로젝트

1. New project → Region **Northeast Asia (Seoul)**, 무료 플랜.
2. Project Settings → API Keys에서 Project URL과 Publishable key를 `.env.local`에 넣는다(`.env.example` 참고).
3. Authentication → Sign In / Providers
   - **Anonymous sign-ins**를 켠다(비로그인 제작용).
   - **Google**을 켜고 아래 2단계에서 만든 Client ID·Client Secret을 넣는다.
   - 이메일 로그인은 쓰지 않으므로 끈다.
   - 구글로 저장하기는 계정 연결(manual linking)을 쓰지 않고 서버가 선물을 옮긴다(`claim_anonymous_gifts`).
4. Authentication → URL Configuration
   - Site URL: 운영 주소(예: `https://only4u-gift.vercel.app`)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://only4u-nine.vercel.app/auth/callback`. 허용 목록에 없는 Vercel Preview 주소에서는 Supabase의 Site URL로 돌아간다.
5. Project Settings → API Keys의 **Secret key**를 `.env.local`의 `SUPABASE_SECRET_KEY`에 넣는다. 서버 전용이며 브라우저 코드·채팅·커밋에 넣지 않는다.
6. SQL Editor에서 `supabase/migrations/` 파일을 이름 순서대로 실행한다(테이블·함수·비공개 `photos` 버킷 생성).
7. Authentication → Rate Limits에서 **익명 로그인(anonymous sign-ins)의 IP당 시간 제한**을 확인한다(비로그인 세션 생성 남용 방지). 사진 업로드의 IP 제한은 서버(`hit_request_limit`)가 건다.
8. 무료 플랜은 7일 동안 요청이 없으면 일시 중지된다. 개발 중 오래 쉬었다면 대시보드에서 다시 켠다.

## 2. Google OAuth 클라이언트

1. Google Cloud Console에서 프로젝트를 만든다.
2. Google Auth Platform → 브랜딩: 앱 이름 `only4u`, 지원 이메일, 개인정보처리방침 주소(운영 주소의 처리방침 페이지).
3. 데이터 액세스(범위): `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`만 추가한다.
4. 클라이언트 → OAuth 클라이언트 ID 만들기 → 웹 애플리케이션
   - 승인된 JavaScript 원본: `http://localhost:3000`, `https://<운영 주소>`
   - 승인된 리디렉션 URI: `https://<project-ref>.supabase.co/auth/v1/callback`
5. 공개 전까지는 "테스트" 상태라 등록한 테스트 사용자만 로그인할 수 있다. 오픈 전에 "프로덕션"으로 전환한다.
   - 브랜딩에 앱 이름·지원 이메일·홈페이지·개인정보처리방침·승인된 도메인·개발자 연락처를 모두 채워야 대상(Audience)에 앱 게시 버튼이 보인다.
   - 승인된 도메인: `vercel.app`은 공용 접미사라 `<이름>.vercel.app` 전체를 넣고, `<project-ref>.supabase.co`도 넣는다.
   - 로고를 올리면 브랜드 심사 대상이 되므로 올리지 않는다(동의 화면에 Supabase 주소가 보일 수 있음).
   - 전환 전후 확인 순서는 [구글 로그인 출시 점검표](qa/google-launch.md)를 따른다.

## 3. Vercel

1. Vercel → Add New → Project → GitHub 저장소 `only4u`를 Import한다. 프로젝트 이름이 `<이름>.vercel.app` 주소가 된다(Framework: Next.js, 빌드 설정은 기본값). Production Branch는 `main`.
2. 함수 리전은 `vercel.json`의 `regions: ["icn1"]`(서울)로 고정한다. 배포 후 Settings → Functions에서 Seoul (icn1)인지 확인한다.
3. Settings → Environment Variables(Production·Preview 모두)에 `.env.example`의 네 값을 넣는다.
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`, `CRON_SECRET`은 **Sensitive**로 표시한다. `CRON_SECRET`은 32자 이상 새 무작위 값(로컬 값 재사용 금지)
   - 환경변수를 바꾼 뒤에는 Redeploy해야 반영된다.
4. 정리 작업: `vercel.json`의 cron 두 개가 매일 03:00·15:00 KST에 `/api/cron/cleanup`을 부른다(삭제·만료 후 24시간 안 정리 보장). Settings → Cron Jobs에서 등록을 확인하고, 필요하면 Run으로 한 번 실행해 로그에 개수만 찍히는지 본다.
5. 운영 주소가 정해지면 Supabase Authentication → URL Configuration의 Site URL·Redirect URLs, Google OAuth의 승인된 JavaScript 원본에 `https://<이름>.vercel.app`를 추가한다(1·2절).
6. 배포 확인: `node scripts/smoke/run.mjs --base-url https://<이름>.vercel.app`(docs/qa/smoke.md). Secure 수신 쿠키와 og:image 절대 주소까지 확인한다.
7. 장애 알림: 외부 감시가 `/api/health`와 `/api/health/upkeep`을 확인한다. 등록 방법과 알림을 받았을 때 할 일은 [장애 대응 문서](runbook.md)에 있다.

## 4. 로컬 실행

```bash
npm install
npm run dev
```

```bash
npm test
```

DB 시나리오 테스트(Docker 필요, 실제 Supabase에 접속하지 않음):

```bash
npm run test:db
```

## 5. 운영자 명령

`20261211000000_ops.sql`을 적용한 프로젝트에 대해 서버 권한이 있는 운영자만 실행한다. 명령은 `NEXT_PUBLIC_SUPABASE_URL`과 `SUPABASE_SERVICE_ROLE_KEY`를 읽으며, 기존 설정의 `SUPABASE_SECRET_KEY`도 사용할 수 있다. 환경변수가 이미 주입된 셸에서는 아래 예시의 `--env-file=.env.local`을 생략한다.

```bash
node --env-file=.env.local scripts/ops/moderate.mjs suspend --reason "신고 확인" --actor "운영자 식별명"
node --env-file=.env.local scripts/ops/moderate.mjs unsuspend --reason "신고 재검토 완료" --actor "운영자 식별명"
node --env-file=.env.local scripts/ops/moderate.mjs delete --gift-id "<선물 UUID>" --reason "제작자 삭제 요청 확인" --actor "운영자 식별명"
node --env-file=.env.local scripts/ops/moderate.mjs status
```

링크로 찾으려면 명령을 먼저 실행하고 안내가 나오면 신고로 받은 전체 공유 링크 또는 토큰 한 줄을 붙여넣는다. 링크를 셸 인자나 `echo` 명령에 적으면 셸 기록에 남을 수 있다. 파이프를 쓸 때는 보호된 입력에서 표준 입력으로 전달한다. 화면에 표시된 선물 ID 앞 8자리·현재 상태·동작을 확인하고 `y`를 입력한다. 승인된 자동화는 `--yes`로 확인 입력을 생략할 수 있다.

`suspend`는 표지·개봉·이미 열어 둔 세션의 새 사진 요청까지 즉시 막는다. `unsuspend` 후 아직 만료되지 않은 선물은 같은 링크에서 다시 열 수 있다. `delete`는 즉시 차단하고 파일은 정리 작업에서 제거한다. 명령 종료 코드는 성공 0, 변경할 대상 없음·취소·운영 오류 1, 잘못된 입력·환경변수 누락 2다.

조치 성공 시 ID 앞 8자리와 상태, 감사 기록 시각을 표시한다. 감사 기록은 Supabase 대시보드의 `moderation_log`에서 해당 시각과 조치로 확인한다. 사유는 1~500자, 처리자는 1~100자로 기록한다. 사유에는 사진·편지 원문, 공유 링크·토큰, 키를 넣지 않는다.

`status`는 사진 저장 추정 MB와 설정 한도 대비 비율, 만료되지 않은 활성 선물 수, 최근 7일 조치 건수를 표시한다. 추정치는 삭제 표시가 없는 원본의 예약 바이트와 DB에 남아 있는 표시용 사진 바이트를 합한다. 아직 올리지 않은 예약이나 파일 삭제에 실패한 고아 객체 때문에 실제 Storage 사용량과 차이가 날 수 있다. 80%를 넘으면 명령에 한 줄로 알린다. Free 요금제의 egress(5GB)는 DB로 잴 수 없으므로 Supabase 대시보드의 사용량에서 본다.

`PHOTO_STORAGE_LIMIT_BYTES`는 새 사진 업로드 예약의 한도이며 기본값은 900,000,000바이트(900MB, 1GB의 90%)다. 값을 조정하려면 앱과 운영자 명령에 동일한 양의 정수를 설정한다. 새 사진까지 합산한 추정치가 이 한도를 넘으면 업로드 자리 발급만 중단하고 한국어 안내를 표시한다. 사용량 조회에 실패하면 업로드를 허용한다. 동시에 진행하는 업로드는 서로의 새 예약을 보기 전 통과할 수 있어 이 값은 여유를 둔 소프트 한도다.
