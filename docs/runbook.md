# 장애 대응 문서

운영 주소는 `https://only4u-nine.vercel.app`이다. 알림을 받으면 아래 표에서 실패한 항목을 찾아 해당 절을 따른다.

## 알림 종류

| 주소 | 503이면 | 급한 정도 |
| --- | --- | --- |
| `/api/health` | 데이터베이스나 사진 저장소가 응답하지 않는다. 선물을 만들거나 열 수 없을 수 있다. | 바로 확인 |
| `/api/health/upkeep` | 저장 공간이 거의 찼거나 정리 작업이 밀렸다. 서비스는 동작 중일 수 있다. | 그날 안에 확인 |

브라우저로 주소를 열면 `{"ok":false,"failed":["database"]}`처럼 실패한 항목이 나온다. 정상이면 `{"ok":true}`다.

| 나온 값 | 볼 곳 |
| --- | --- |
| 주소가 아예 열리지 않거나 404·500 | [1. 사이트가 열리지 않을 때](#1-사이트가-열리지-않을-때) |
| `database`, `storage` | [2. 데이터베이스나 사진 저장소가 멈췄을 때](#2-데이터베이스나-사진-저장소가-멈췄을-때) |
| `storage_space` | [3. 저장 공간이 찼을 때](#3-저장-공간이-찼을-때) |
| `cleanup` | [4. 정리 작업이 밀렸을 때](#4-정리-작업이-밀렸을-때) |

`upkeep`에서 두 항목이 함께 실패하면 데이터베이스 문제일 수 있으니 `/api/health`부터 본다.

서버 오류 기록은 Vercel 프로젝트의 Logs에서 본다. **무료 요금제는 1시간만 보관하므로 알림을 받으면 먼저 기록을 확인하고 필요한 줄을 복사해 둔다.** 복사한 내용에 선물 링크가 있으면 지운다.

## 1. 사이트가 열리지 않을 때

1. [Vercel 상태](https://www.vercel-status.com)에 장애 공지가 있는지 본다. 있으면 복구를 기다린다.
2. 방금 배포했다면 이전 배포로 되돌린다.
   1. Vercel 프로젝트 첫 화면의 Production Deployment에서 **Instant Rollback**을 누른다.
   2. 바로 이전 배포를 고르고 **Continue** → **Confirm Rollback**을 누른다. 무료 요금제는 바로 이전 배포로만 되돌릴 수 있다.
   3. `/api/health`와 소개 화면이 열리는지 본다.
3. 되돌린 뒤에는 `main`에 머지해도 운영에 자동으로 반영되지 않는다. 고친 배포가 준비되면 Production Deployment의 **Manage**에서 그 배포를 골라 **Confirm**을 누른다. 그때부터 자동 반영도 다시 켜진다.

되돌리기는 코드만 되돌린다. 데이터베이스 변경(`supabase/migrations`)과 환경변수는 그대로 남는다. 직전 배포에 데이터베이스 변경이 함께 있었다면 이전 코드가 바뀐 데이터베이스에서도 동작하는지 먼저 확인한다.

## 2. 데이터베이스나 사진 저장소가 멈췄을 때

1. [Supabase 상태](https://status.supabase.com)에 장애 공지가 있는지 본다. 있으면 복구를 기다린다.
2. Supabase 대시보드에서 only4u 프로젝트가 일시 중지(Paused)인지 본다. 무료 요금제는 7일 동안 사용이 거의 없으면 멈춘다. **Resume project**를 누르면 데이터와 설정이 그대로 돌아온다.
3. 프로젝트가 켜져 있는데도 실패하면 대시보드의 사용량에서 한도(저장소 1GB, 전송량 5GB)를 넘었는지 본다.
4. 방금 Supabase 키나 Vercel 환경변수를 바꿨다면 `NEXT_PUBLIC_SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 확인하고 Redeploy한다.

백업이 없으므로 지워진 데이터는 복구할 수 없다. 원인을 모를 때 프로젝트를 지우거나 새로 만들지 않고, 테이블을 직접 고치지 않는다. 사용자에게 데이터가 복구된다고 안내하지 않는다.

## 3. 저장 공간이 찼을 때

설정한 한도(기본 900MB)의 90%부터 알림이 온다. 한도를 넘으면 새 사진 업로드만 막히고 이미 만든 선물은 계속 열린다.

1. 사용량을 확인한다: `node --env-file=.env.local scripts/ops/moderate.mjs status`
2. `cleanup`도 함께 실패했다면 4절부터 처리한다. 지워야 할 파일이 남아 공간을 차지할 수 있다.
3. 정리가 정상인데도 부족하면 만료로 줄어들 때까지 기다리거나 Supabase 요금제를 올린다. 요금제를 올렸다면 `PHOTO_STORAGE_LIMIT_BYTES`도 올리고 Redeploy한다.

공간을 만들려고 유효한 선물이나 저장소 파일을 직접 지우지 않는다.

## 4. 정리 작업이 밀렸을 때

삭제·만료된 선물이 24시간 넘게 남아 있거나, 파일 삭제가 재시도 상한(10회)에 도달한 상태다. 링크와 사진은 이미 차단돼 있다. 24시간 안에 지운다고 안내했으므로 그날 안에 처리한다.

1. Vercel 프로젝트의 Settings → Cron Jobs에서 `/api/cron/cleanup` 두 개가 켜져 있는지 보고 **Run**을 누른다.
2. Logs에서 `[cleanup]` 줄을 본다.
   - 줄이 없고 401이면 `CRON_SECRET`이 16자 이상으로 설정돼 있는지 확인하고 Redeploy한다.
   - `errors`에 값이 있으면 앞부분이 실패한 단계 이름이다. 2절에 따라 Supabase 상태를 먼저 본다.
   - `unfinished`가 `true`면 시간이 모자란 것이므로 다시 **Run**을 누른다.
   - `unusedAssetFilesExhausted`가 0보다 크면 자동 재시도가 끝난 파일이 있다. 다시 실행해도 지워지지 않으므로 원인을 고친 뒤 개발자가 처리한다.
3. `/api/health/upkeep`이 `{"ok":true}`로 돌아오는지 확인한다.

이 점검은 삭제·만료된 선물과 재시도가 끝난 파일만 본다. 변환 뒤 남은 원본 사진의 정리 실패는 `[cleanup]` 줄의 `errors`로만 알 수 있다.

## 5. 신고를 받았을 때

1. 받은 선물 링크로 노출을 중지한다. 링크는 명령에 적지 않고, 실행한 뒤 안내가 나오면 붙여 넣는다.

   ```bash
   node --env-file=.env.local scripts/ops/moderate.mjs suspend --reason "신고 확인" --actor "운영자 식별명"
   ```

2. 문제가 없으면 `unsuspend`, 삭제 요청이면 `delete`로 처리한다. 자세한 사용법은 [운영자 명령](setup.md#5-운영자-명령)에 있다.

## 6. 키가 노출됐을 때

1. `SUPABASE_SECRET_KEY`가 노출됐다면 Supabase의 Project Settings → API Keys에서 새 키를 만든다. Vercel 환경변수를 새 키로 바꾸고 Redeploy한 뒤, `/api/health`가 정상인지 확인하고 옛 키를 지운다.
2. `CRON_SECRET`이 노출됐다면 32자 이상의 새 무작위 값으로 바꾸고 Redeploy한다.

## 복구한 뒤

1. `/api/health`와 `/api/health/upkeep`이 모두 `{"ok":true}`인지 본다.
2. 휴대폰에서 선물을 하나 만들어 발행하고, 링크를 열어 본 뒤 삭제한다.
3. 시각, 원인, 한 일을 적어 둔다. 별명·사진·편지·선물 링크는 적지 않는다.

## 외부 감시 설정 (UptimeRobot)

무료 요금제로 5분마다 확인한다. 점검 주소에는 비밀 값이 없다.

1. [UptimeRobot](https://uptimerobot.com)에 가입하고 메일 인증을 마친다.
2. **Add New Monitor**를 누르고 종류는 **HTTP(s)** 로 둔다.
3. 주소에 `https://only4u-nine.vercel.app/api/health`, 이름에 `only4u 서비스`를 넣는다.
4. 알림 받을 메일을 고르고 간격이 5분인지 확인한 뒤 **Create monitor**를 누른다.
5. 같은 방법으로 `https://only4u-nine.vercel.app/api/health/upkeep`을 `only4u 정리·용량`으로 하나 더 만든다.

운영 주소가 바뀌면 두 주소도 바꾼다.
