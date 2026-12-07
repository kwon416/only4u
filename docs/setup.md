# 개발 환경 준비

계정은 이미 있다고 가정한다(Vercel·Supabase는 GitHub 계정으로 가입). 모든 키는 저장소에 커밋하지 않는다.

## 1. Supabase 프로젝트

1. New project → Region **Northeast Asia (Seoul)**, 무료 플랜.
2. Project Settings → API Keys에서 Project URL과 Publishable key를 `.env.local`에 넣는다(`.env.example` 참고).
3. Authentication → Sign In / Providers
   - **Anonymous sign-ins**를 켠다(비로그인 제작용).
   - **Google**을 켜고 아래 2단계에서 만든 Client ID·Client Secret을 넣는다.
   - 이메일 로그인은 쓰지 않으므로 끈다.
4. Authentication → URL Configuration
   - Site URL: 운영 주소(예: `https://only4u-gift.vercel.app`)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://<운영 주소>/auth/callback`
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
