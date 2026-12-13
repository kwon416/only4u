# 구글 로그인 출시 점검표

운영 주소는 `https://only4u-nine.vercel.app`이다. 확인 결과에는 상태와 날짜만 남기고 자격 증명, 이메일 값, 코드, 쿠키, 공유 링크는 기록하지 않는다.

## 1. Google Auth Platform

- [ ] **브랜딩**에서 앱 이름 `only4u`, 지원 이메일과 개발자 연락처는 운영 이메일로 지정한다. 홈페이지는 운영 주소의 `/`, 개인정보처리방침은 `/privacy`로 지정하고 승인된 도메인을 확인한다.
- [ ] **데이터 액세스**에서 `openid`, `…/auth/userinfo.email`, `…/auth/userinfo.profile`만 확인하고 사용하지 않는 범위를 제거한다.
- [ ] **클라이언트**에서 JavaScript 원본 `http://localhost:3000`, `https://only4u-nine.vercel.app` 및 리디렉션 URI `https://<project-ref>.supabase.co/auth/v1/callback`을 확인한다. 콜백은 Supabase의 Google 제공자 화면에서 복사한다.
- [ ] **대상(Audience)**에서 외부 사용자용 앱의 **앱 게시**를 선택해 게시 상태를 **프로덕션**으로 전환한다. 기본 범위에는 민감·제한 범위 심사가 필요하지 않다. 앱 이름·로고를 동의 화면에 표시하기 위한 브랜드 확인에는 도메인 소유 확인이 필요할 수 있으므로 출시 기본안은 로고 미등록이다. [게시 상태](https://support.google.com/cloud/answer/15549945) · [브랜드 확인](https://support.google.com/cloud/answer/13464321) · [범위 심사](https://support.google.com/cloud/answer/13463073)

동의 화면에 기본 `<project-ref>.supabase.co`가 표시되는 것은 정상이다. Supabase 맞춤 도메인은 이번 출시 범위 밖이다. [Supabase Google 로그인](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

확인 날짜·결과 ____________________

## 2. Supabase Authentication

- [ ] **Sign In / Providers**에서 Google 켬, Anonymous 켬, Email 끔을 확인한다.
- [ ] **Allow manual linking**을 켠다. 꺼져 있으면 연결 요청은 `manual_linking_disabled`로 실패하며 기존 연결 실패 안내가 나온다. [오류 코드](https://supabase.com/docs/guides/auth/debugging/error-codes)
- [ ] **URL Configuration**에서 Site URL `https://only4u-nine.vercel.app`, Redirect URLs `http://localhost:3000/auth/callback` 및 `https://only4u-nine.vercel.app/auth/callback`을 확인한다.
- [ ] **Rate Limits**에서 익명 로그인 IP당 시간 제한을 확인한다. 시간당 __________회.

허용 목록에 없는 Preview는 Site URL로 돌아간다. Preview 로그인이 필요하면 관리하는 배포 주소를 정확히 등록하는 방안을 우선 검토한다. `https://*-<팀>.vercel.app/**`는 패턴에 맞는 다른 Preview와 임의 경로까지 허용할 수 있으므로 소유 범위를 검토한 뒤 결정한다. [Supabase 리디렉션 설정](https://supabase.com/docs/guides/auth/redirect-urls)

확인 날짜·결과 ____________________

## 3. Vercel

- [ ] **Cron Jobs**에 `/api/cron/cleanup`(03:00 KST)과 `/api/cron/cleanup?run=2`(15:00 KST)가 표시된다.
- [ ] **Environment Variables**에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`이 설정돼 있다.
- [ ] **Functions**의 리전이 Seoul (`icn1`)이다.

확인 날짜·결과 ____________________

## 4. 게시 후 실기기 확인

| 확인할 동작 | 날짜 | 기기 | OS 버전 | 브라우저 또는 앱 버전 | 결과 |
| --- | --- | --- | --- | --- | --- |
| 테스트 사용자 목록에 없는 구글 계정으로 운영 주소에서 로그인 → `/my` | | | | | |
| 구글 화면에서 취소 → `/login-error` | | | | | |
| 익명 상태로 시험 선물을 만든 뒤 구글 연결 → 같은 선물 유지, 발행본 만료일 유지 | | | | | |
| 카카오톡 iOS·Android에서 `/start` → 외부 브라우저 안내와 비로그인 시작 확인 | | | | | |

시험 선물은 확인 후 삭제한다. `only4u.page` 이전은 출시 차단 항목이 아니다. 이전 시 Google JavaScript 원본과 실제 OAuth 콜백(기존 Supabase 콜백 또는 변경된 콜백), Supabase Redirect URLs를 함께 점검·추가한다.

## X13 코드 검토

| 항목 | 결과 |
| --- | --- |
| A1 권한 | 통과. 두 SDK 호출은 provider와 redirectTo만 설정한다. Google 기본 범위만 사용한다. |
| A2 복귀 주소 | 통과. 현재 origin의 `/auth/callback`을 사용한다. Preview 동작은 위 설정 참고. |
| A3 콜백 | 수정함. URL 구분 문자 검증과 실패 분기를 보강했다. 연결 쿠키는 원래 경로에서 만료한다. 최종 Location에 코드와 제공자 오류를 붙이지 않고 앱 코드에서 기록하지 않는다. 최초 콜백 요청 자체에 쿼리가 들어오므로 호스팅 접근 로그의 보존·마스킹은 별도 확인이 필요하다. |
| A4 계정 연결 | 수정함. 연결 URL을 받지 못하거나 호출에 실패하면 연결 쿠키를 정리한다. `identity_already_exists`가 반환되면 공통 실패 안내가 나온다. 앱은 실패 시 세션을 교체하거나 선물 소유권을 갱신하는 로직을 실행하지 않는다. 실제 제공자 충돌은 운영 계정으로 재현하지 않았다. |
| A5 인앱 | 수정함. 네이버·페이스북·라인·데스크톱 Chrome UA 테스트를 추가했다. 카카오 외부 열기 링크는 `/start`의 origin과 경로만 사용한다. 쿼리·해시는 포함되지 않으며 수신 페이지에서는 호출하지 않는다. |
| A6 오류 화면 | 제안. 기존 화면에서 재시도·외부 브라우저 방법을 안내하고 시작 화면으로 이동할 수 있다. 비로그인 시작은 그 화면에서 가능하다. |
| A7 개인정보 | 제안. 안내는 이메일·이름, 목적, 선물 보관·삭제, Google 위탁을 명시한다. 앱은 인증 이메일을 본인 화면에 표시하고 선물 테이블에 Google 프로필을 별도 저장하지 않는다. Supabase Auth는 이메일을 `auth.users.email`에 두고 Google에서 받은 이름·사진 URL 등의 제공자 메타데이터를 `auth.users.raw_user_meta_data`(API의 `user_metadata`)와 `auth.identities.identity_data`에 보관할 수 있다. 운영 데이터의 실제 필드와 계정 정보 보관·삭제 절차는 미확인이다. |

제안 문구(A4·A6) “이미 다른 only4u 계정에 연결된 구글 계정은 여기서 연결할 수 없어요. 다른 구글 계정으로 다시 시도하거나, 시작 화면에서 로그인 없이 계속 이용할 수 있어요.”

A7은 운영 Auth에서 값의 내용 없이 필드 유무를 확인한 뒤, 프로필 사진 URL이 보관된다면 수집 항목에 추가하고 계정 삭제 요청 방법과 보관 기간을 선물의 보관 기간과 구분해 안내한다. [Supabase 사용자 객체](https://supabase.com/docs/guides/auth/users)
