# 선물 포장·스토리 사진·마무리 연출 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 받는 화면을 "표지 → 사진 스토리(자동 넘김) → 편지 → 포장별 마무리 연출"로 바꾸고, 보내는 사람이 미리보기에서 선물 포장 3종 중 하나를 고르게 한다. 사진 한도는 12장.

**Architecture:** 초안 문서에 선택 필드 `wrap`을 추가하고(없으면 `snow-night`), 렌더러는 루트의 `data-wrap` 속성으로 색 변수와 표지·마무리 컴포넌트를 바꾼다. 스토리 넘김 판단과 장면 목록은 순수 함수로 분리해 `node --test`로 검증하고, 화면 전환·제스처는 Motion, 마무리 파티클은 canvas-confetti가 맡는다. DB 함수의 6장 하드코딩과 `wrap` 검사는 새 마이그레이션으로 바꾼다.

**Tech Stack:** Next.js 16.4 / React 19.3 / TypeScript, Supabase(PostgreSQL 함수), `motion` 15.x, `canvas-confetti` 1.9.x(+`@types/canvas-confetti`), 테스트는 `node --experimental-strip-types --test`(npm test)와 `scripts/test-db.sh`(npm run test:db).

**Spec:** `docs/superpowers/specs/2026-12-14-gift-wrap-story-design.md`

## Global Constraints

- 포장 ID는 정확히 `snow-night` | `red-ribbon` | `fireplace`. 기본값 `snow-night`. 화면 이름(제안): 눈 내리는 밤 / 빨간 리본 / 따뜻한 벽난로.
- 사진 1~12장, 장당 15MB, 전체 60MB(그대로). 하나 더 전하는 말: 최대 200자, 선택, 데이터 키는 `giftHint` 유지.
- 자동 넘김: 사진당 5000ms, 사진이 다 불러와진 뒤부터 센다. 마지막 사진 다음은 편지로 자동 이동. 편지에서는 자동 이동 없음.
- `prefers-reduced-motion: reduce`이면 자동 넘김 없음, 전환 즉시, 마무리는 정지 장면.
- 마무리 연출은 3~4초 안에 끝나고 정지 화면에서 "메리 크리스마스", "○○가" 서명, (있으면) 하나 더 전하는 말을 보여 준다.
- 새 의존성은 `motion`, `canvas-confetti`, `@types/canvas-confetti`(dev)만. Lottie·GSAP·tsParticles·음악 금지. 그림은 직접 그린 SVG.
- 포장은 선물 페이지(미리보기·받는 화면)에만 적용. OG·HTML title은 공통 그대로. 표지 API 응답에 `wrap`만 추가하고 사진·편지·말은 `선물 열기` 이후에만 받는다.
- 새 DB 함수: `revoke execute ... from public, anon, authenticated` + `grant execute ... to service_role` + `npm run test:db` 시나리오.
- 운영 Supabase 마이그레이션 적용은 사용자 승인 후. 앱 배포보다 먼저 적용한다.
- 제품 문구는 한국어, 설명 문구는 최소화(사용자 선호). 이전·다음·일시정지 버튼은 항상 보인다.
- 기준 브랜치: `claude/project-thread-q3vpvz`. PR 8(작성 화면 이름 변경·사진 드래그 정렬)이 main에 들어오면 Task 7 전에 `git merge origin/main`.
- 클라우드 세션에서 화면 확인은 `next dev`가 아니라 `npm run build && npm start`.

## Review Focus

1. 기존 초안·공개본에 `wrap` 키가 없는 경우: 편집기에서 열고 저장·재발행해도 오류 없이 `snow-night`가 된다 → Task 1 parse 테스트, Task 2 DB 테스트.
2. 사진 하나가 불러오기에 실패한 상태: 자동 넘김이 멈추고 "다음"으로 계속 읽을 수 있다 → Task 3 `canAutoAdvance` 테스트.
3. 탭이 백그라운드로 갔다 돌아올 때: 그 사이에 넘어가 있지 않다 → Task 3 테스트(hidden).
4. 편집 미리보기에서 사진을 지우거나 순서를 바꾸는 중: 미리보기가 자동으로 넘어가며 편집 포커스를 빼앗지 않는다 → Task 3 테스트(mode preview는 자동 넘김 없음), Task 4 확인.
5. 7~12장 초안을 운영 DB 마이그레이션 전에 저장: 이 순서를 막기 위해 배포 순서를 Task 9에 고정한다(마이그레이션 → 앱).

---

### Task 1: 포장 ID와 데이터 계약(12장, `wrap`)

**Files:**
- Create: `src/lib/draft/wrap.ts`, `src/lib/draft/wrap.test.ts`
- Modify: `src/lib/draft/types.ts`, `src/lib/draft/parse.ts`, `src/lib/draft/limits.ts`, `src/lib/draft/load.ts`, `src/lib/view/gift.ts`, `src/components/gift-renderer/types.ts`, `src/components/editor/model.ts`, `docs/gift-draft.schema.json`, `docs/gift-draft.example.json`
- Test: `src/lib/draft/parse.test.ts`, `src/lib/draft/validate.test.ts`, `src/lib/view/view.test.ts`, `src/components/editor/model.test.ts`

**Interfaces:**
- Produces (`src/lib/draft/wrap.ts`):
  - `export const WRAP_IDS = ["snow-night", "red-ribbon", "fireplace"] as const;`
  - `export type WrapId = (typeof WRAP_IDS)[number];`
  - `export const DEFAULT_WRAP: WrapId = "snow-night";`
  - `export function isWrapId(v: unknown): v is WrapId`
  - `export function wrapOrDefault(v: unknown): WrapId` — 없거나 모르는 값이면 `DEFAULT_WRAP`(읽기 전용 경로용).
- Produces: `GiftDraft.wrap: WrapId`, `RenderCover.wrap: WrapId`, `RenderGift.wrap: WrapId`(RenderGift는 RenderCover의 필드를 포함), `EditorFields.wrap: WrapId`, `LIMITS.photos.max === 12`.

- [ ] **Step 1: 실패하는 테스트 작성**
  - `wrap.test.ts`: `isWrapId("red-ribbon") === true`, `isWrapId("pink") === false`, `wrapOrDefault(undefined) === "snow-night"`, `wrapOrDefault("fireplace") === "fireplace"`, `wrapOrDefault(3) === "snow-night"`.
  - `parse.test.ts`: "wrap 없는 기존 문서" → `ok`, `value.wrap === "snow-night"`; `wrap: "fireplace"` → `value.wrap === "fireplace"`; `wrap: "pink"` → `{ ok: false, path: "wrap" }`; 기존 "사진 7장" 거부 케이스를 "사진 13장"으로 바꾸고 12장은 통과.
  - `validate.test.ts`: 기존 six/seven 테스트를 12장 통과·13장 `path === "photos"`로 바꾼다.
  - `view.test.ts`: `coverFromSnapshot({ recipientName: "a", senderName: "b" }).wrap === "snow-night"`, `giftFromSnapshot({ ..., wrap: "red-ribbon" }, ...).wrap === "red-ribbon"`.
  - `model.test.ts`: `draftFromFields(fieldsFromDraft(doc, {})).wrap === doc.wrap`, `renderGiftFromFields(...)`의 `wrap`이 필드와 같다.
- [ ] **Step 2: `npm test` 실행 → 위 테스트 FAIL 확인**
- [ ] **Step 3: 구현**
  - `wrap.ts` 작성. `types.ts`의 `GiftDraft`에 `wrap: WrapId`, `emptyDraft()`에 `wrap: DEFAULT_WRAP`.
  - `parse.ts`: 필수 키 집합은 그대로 두고 `wrap`만 선택 키로 허용(그 외 추가 키는 계속 거부). 있으면 `isWrapId`로 검사해 실패 시 `path: "wrap"`, 없으면 `DEFAULT_WRAP`.
  - `limits.ts`: `photos: { min: 1, max: 12 }`. `PHOTO_FILE`은 그대로.
  - `load.ts`: 반환 `document`에 `wrap: wrapOrDefault(row.document.wrap)`를 채운다.
  - `view/gift.ts`: `Snapshot`에 `wrap?: unknown`, `coverFromSnapshot`이 `wrap: wrapOrDefault(snapshot.wrap)`를 넣는다.
  - `gift-renderer/types.ts`: `RenderCover`·`RenderGift`에 `wrap`. 주석의 "1~6장"을 "1~12장"으로, `giftHint` 주석을 "하나 더 전하는 말(빈 문자열 가능). 마무리 장면에 바로 표시"로.
  - `editor/model.ts`: `EditorFields.wrap`, 세 변환 함수가 `wrap`을 그대로 옮긴다. `textForCopy`의 "선물 힌트:" 라벨을 "하나 더 전하는 말:"로.
  - 스키마: `wrap` 속성 `{ "enum": ["snow-night","red-ribbon","fireplace"], "description": "선물 포장. 없으면 snow-night." }`를 `properties`에 추가(required에는 넣지 않음), `photos.maxItems` 12, 설명의 "1~6장" → "1~12장", `giftHint` 설명을 "하나 더 전하는 말. 선택, 최대 200자. 마무리 장면에 표시"로. example에 `"wrap": "snow-night"`.
  - 렌더러·편집기 등에서 타입 오류가 나는 곳은 `wrap`을 넘기는 최소 수정만 한다(UI는 이후 Task).
- [ ] **Step 4: `npm test` PASS, `npx tsc --noEmit` 오류 0 확인**
- [ ] **Step 5: 커밋** — `git commit -m "선물 포장 wrap 필드와 사진 12장 데이터 계약"`

---

### Task 2: DB 마이그레이션(12장, `wrap` 검사, 공개본 사진 목록)

**Files:**
- Create: `supabase/migrations/20261214000000_wrap_photos12.sql`, `supabase/tests/80_wrap.sql`
- Modify: `src/lib/draft/load.ts`(공개본 사진 목록 읽기)

**Interfaces:**
- Produces (SQL): `public.get_published_asset_ids(p_owner uuid, p_gift_id uuid) returns uuid[]` — 소유자가 아니면 기존 소유권 오류와 같은 errcode로 실패, 공개본이 없으면 빈 배열, 있으면 `gifts.active_publication_id`가 가리키는 `publications.asset_ids`.
- Produces (TS): `LoadedDraft.publishedAssetIds: string[]`(발행 전이면 `[]`).

- [ ] **Step 1: 실패하는 DB 시나리오 작성(`80_wrap.sql`)** — 기존 `10_scenarios.sql`의 `t.ok`/`t.expect_error`와 사용자 생성 방식을 따른다.
  - `wrap` 없는 문서 저장 → 성공.
  - `wrap: "red-ribbon"` 저장 → 성공, `wrap: "pink"` 저장 → `O4422`.
  - 사진 12장(모두 ready) 발행 → 성공, 13장 저장 → `O4422`.
  - `get_published_asset_ids`: 발행 전 `'{}'`, 발행 후 발행한 assetId 배열과 같음, 다른 사용자 호출 → 소유권 오류, `authenticated` 역할 실행 → `42501`.
- [ ] **Step 2: `npm run test:db` → 새 시나리오 FAIL 확인**
- [ ] **Step 3: 마이그레이션 작성**
  - `create or replace function public.assert_draft_shape` — init의 본문을 그대로 옮기고 `> 6`을 `> 12`로, `p_document ? 'wrap'`이면 `p_document ->> 'wrap' in ('snow-night','red-ribbon','fireplace')` 아니면 `invalid_document`(`O4422`).
  - `create or replace function public.publish_gift` — init 본문 그대로, `cardinality(v_asset_ids) > 6`만 `> 12`로.
  - `get_published_asset_ids` 추가 + revoke/grant. 소유권 확인은 `get_draft`(owner_share 버전)와 같은 방식.
  - 파일 맨 위에 "운영 적용은 사용자 승인 후, 앱 배포 전에" 주석.
- [ ] **Step 4: `load.ts`에서 `get_published_asset_ids`를 호출해 `publishedAssetIds` 채우기**(오류면 `[]`로 두지 말고 기존 `error` 경로로 반환).
- [ ] **Step 5: `npm run test:db` 전부 PASS, `npm test` PASS**
- [ ] **Step 6: 커밋** — `git commit -m "DB: 사진 12장·wrap 검사·공개본 사진 목록"`

---

### Task 3: 장면 목록과 스토리 넘김 규칙(순수 함수)

**Files:**
- Modify: `src/components/gift-renderer/scenes.ts`, `src/components/gift-renderer/scenes.test.ts`
- Create: `src/components/gift-renderer/story.ts`, `src/components/gift-renderer/story.test.ts`

**Interfaces:**
- Produces (`scenes.ts`): `Scene = cover | photo | letter | ending`(`hint` 제거). `getScenes(gift)`는 항상 `[cover, ...photos, letter, ending]`, ending의 key는 `"ending"`.
- Produces (`story.ts`):
  - `export const STORY_PHOTO_MS = 5000;`
  - `export type AutoAdvanceInput = { mode: "preview" | "recipient"; sceneKind: Scene["kind"]; reducedMotion: boolean; hidden: boolean; userPaused: boolean; holding: boolean; photoReady: boolean; manualControl: boolean };`
  - `export function canAutoAdvance(i: AutoAdvanceInput): boolean` — `mode === "recipient" && sceneKind === "photo" && photoReady && !reducedMotion && !hidden && !userPaused && !holding && !manualControl`일 때만 true.
  - `export function tapAction(x: number, width: number): "prev" | "next"` — `x < width / 3`이면 prev.
  - `export function swipeAction(dx: number, threshold = 48): "prev" | "next" | null` — `dx <= -threshold` next, `dx >= threshold` prev.

- [ ] **Step 1: 테스트 작성**
  - `scenes.test.ts`: 힌트 있음/없음 모두 마지막 장면 kind가 `"ending"`, `hint` kind 없음, 사진 12장이면 장면 수 15.
  - `story.test.ts`: 기본 입력(recipient, photo, ready, 나머지 false) → true. 각각 `mode:"preview"`, `sceneKind:"letter"`, `reducedMotion`, `hidden`, `userPaused`, `holding`, `!photoReady`, `manualControl` 하나씩 바꾸면 false. `tapAction(99, 300) === "prev"`, `tapAction(100, 300) === "next"`. `swipeAction(-60) === "next"`, `swipeAction(60) === "prev"`, `swipeAction(20) === null`.
- [ ] **Step 2: `npm test` FAIL 확인**
- [ ] **Step 3: 구현**(GiftRenderer의 `hint` 분기는 컴파일만 되게 ending 자리 표시로 바꾼다. 실제 UI는 Task 4·6)
- [ ] **Step 4: `npm test` PASS**
- [ ] **Step 5: 커밋** — `git commit -m "장면 목록에 마무리 장면, 스토리 자동 넘김 규칙"`

---

### Task 4: 사진 스토리 화면

**Files:**
- Create: `src/components/gift-renderer/StoryPhotos.tsx`, `src/components/gift-renderer/StoryPhotos.module.css`
- Modify: `src/components/gift-renderer/GiftRenderer.tsx`, `GiftRenderer.module.css`, `package.json`(motion), `src/app/dev/renderer/fixtures.ts`(12장 픽스처)

**Interfaces:**
- Consumes: Task 3의 `canAutoAdvance`, `tapAction`, `swipeAction`, `STORY_PHOTO_MS`.
- Produces: `StoryPhotos({ photos, index, mode, onIndexChange, onFinished })` — `onFinished`는 마지막 사진 다음으로 넘어갈 때 호출(렌더러가 편지로 이동).

- [ ] **Step 1: `npm i motion@^15`**
- [ ] **Step 2: 구현**
  - 위쪽 진행 막대: 사진 수만큼, 지난 것은 가득, 현재는 CSS `animation`(길이 `STORY_PHOTO_MS`)으로 차오르고 `canAutoAdvance`가 false면 `animation-play-state: paused`. 막대의 `animationend`로 다음 이동(타이머와 막대가 어긋나지 않게).
  - 사진 영역: 기존 `Photo`(원본 비율, 실패 시 재시도) 재사용. `onLoad`로 `photoReady`.
  - 터치: 사진 영역 `pointerup`에서 `tapAction`, Motion `drag="x"`의 `onDragEnd`에서 `swipeAction`. 길게 누르기(300ms 이상 pointerdown 유지)는 `holding`.
  - 버튼(항상 보임): 이전 / 일시정지·재생(`aria-pressed`) / 다음. 키보드: ←/→, 스페이스.
  - 사용자가 버튼·키보드로 조작하면 `manualControl = true`(이후 자동 넘김 멈춤, 재생 버튼으로 다시 켤 수 있음).
  - `document.visibilitychange`로 `hidden`. `matchMedia("(prefers-reduced-motion: reduce)")` 변경 구독.
  - 전환: Motion `AnimatePresence`로 좌우 슬라이드 0.25s, reduced면 전환 없음.
  - 자동 넘김으로 바뀔 때는 포커스를 옮기지 않고, 수동 이동 때만 기존처럼 제목으로 포커스.
  - 렌더러 헤더의 기존 점 표시는 사진 장면에서 숨기고(스토리 막대가 대신), 편지·마무리에서는 유지.
- [ ] **Step 3: 화면 확인** — `npm run build && npm start` 후 Playwright로 `/dev/renderer`의 12장 픽스처: 5초 뒤 2번째 사진, 일시정지 후 7초 대기해도 그대로, 오른쪽 탭 → 다음, reduced-motion 에뮬레이션에서 자동 넘김 없음, 마지막 사진 뒤 편지. 스크린샷 1장(deviceScaleFactor 1)으로 막대·버튼이 잘리지 않는지 360×640에서 확인.
- [ ] **Step 4: `npm test`, `npm run lint` PASS**
- [ ] **Step 5: 커밋** — `git commit -m "사진 스토리 넘김(자동·탭·스와이프·일시정지)"`

---

### Task 5: 포장 3종 테마(색·표지·배경 효과)

**Files:**
- Create: `src/components/gift-renderer/wraps/WrapCover.tsx`, `wraps/RibbonCover.tsx`, `wraps/FireplaceCover.tsx`, `wraps/wraps.module.css`
- Modify: `GiftRenderer.tsx`(루트에 `data-wrap={gift?.wrap ?? cover.wrap}`, 표지·헤더 배경을 `WrapCover`로), `GiftRenderer.module.css`(색 변수를 `[data-wrap="…"]`별로)

**Interfaces:**
- Consumes: `RenderCover.wrap`(Task 1).
- Produces: `WrapCover({ wrap, variant: "cover" | "band" })` — 표지 전체 배경 / 열린 뒤 위쪽 띠.

- [ ] **Step 1: 구현**
  - `snow-night`: 지금 그대로(`WinterSky`, `WinterLand`, `Snowfall`). 기존 화면과 픽셀 단위로 달라지지 않게 한다.
  - `red-ribbon`: 크림색 포장지 바탕, 대각 리본과 큰 나비매듭 SVG, 효과는 반짝임 몇 개(CSS, reduced면 정지).
  - `fireplace`: 짙은 갈색·주황 바탕, 벽난로 아치와 불빛 SVG, 떠오르는 불티(기존 `Snowfall` 캔버스를 색·방향 옵션으로 재사용하거나 CSS).
  - 각 포장의 글자·버튼 색은 배경 대비 WCAG AA(본문 4.5:1, 큰 글자·버튼 3:1). 편지·사진 장면의 배경은 옅게.
  - 표지의 `선물 상자` SVG는 공통, 색만 포장 변수.
- [ ] **Step 2: 화면 확인** — 3종 × (표지, 사진, 편지) 스크린샷을 360×780, deviceScaleFactor 2로 찍어 `/mnt/project-files/design/gift-wrap/`에 저장(사용자 시안 확인용). 대비는 Playwright에서 계산하거나 색 값으로 확인해 기록.
- [ ] **Step 3: `npm test`, `npm run lint` PASS**
- [ ] **Step 4: 커밋** — `git commit -m "선물 포장 3종 테마"`

---

### Task 6: 마무리 장면과 연출 3종

**Files:**
- Create: `src/components/gift-renderer/endings/Ending.tsx`, `endings/StarfallEnding.tsx`, `endings/BloomEnding.tsx`, `endings/SnowHeartEnding.tsx`, `endings/endings.module.css`
- Modify: `GiftRenderer.tsx`(`Hint` 컴포넌트와 관련 CSS 삭제, 편지 끝 `선물 마저 열기`, ending 장면), `package.json`(canvas-confetti, @types/canvas-confetti)

**Interfaces:**
- Consumes: `Scene` kind `"ending"`(Task 3), `RenderGift.wrap`·`giftHint`·`senderName`.
- Produces: `Ending({ wrap, senderName, message, reducedMotion })`.

- [ ] **Step 1: `npm i canvas-confetti@^1.9 && npm i -D @types/canvas-confetti`**
- [ ] **Step 2: 구현**
  - 편지 장면 아래 버튼 문구는 `다음` 대신 `선물 마저 열기`. 마무리 장면 버튼은 `처음부터 다시 보기`(첫 사진으로).
  - 공통 정지 화면: 제목 "메리 크리스마스", 서명 "{senderName}가", `message`가 있으면 그 아래 줄바꿈 유지 일반 텍스트. 장면 제목 포커스는 기존 규칙.
  - `snow-night` → StarfallEnding: 위에서 별 모양 파티클이 쏟아지고(confetti `shapeFromPath` 별), 큰 별 SVG가 켜진다.
  - `red-ribbon` → BloomEnding: 리본이 풀리는 SVG 애니메이션(Motion) 후 상자에서 꽃 SVG가 피어나고 꽃잎 파티클.
  - `fireplace` → SnowHeartEnding: 흩날리는 눈송이 SVG가 Motion으로 하트 모양 좌표로 모인다.
  - 모두 3~4초 안에 끝남. canvas-confetti는 `confetti.create(canvas, { resize: true, disableForReducedMotion: true })`로 장면 안 캔버스에만 그린다. 저사양 대비 `particleCount`는 80 이하.
  - reduced면 각 연출의 마지막 정지 장면만 그린다.
  - 연출 중에도 정지 화면 텍스트는 DOM에 있어 스크린리더가 읽을 수 있게(시각적으로만 늦게 나타냄).
- [ ] **Step 3: 화면 확인** — 3종 × (연출 중 1장, 정지 화면 1장, reduced 정지 1장) 스크린샷을 Task 5와 같은 폴더에 저장. 콘솔 오류 0.
- [ ] **Step 4: `npm test`, `npm run lint` PASS**
- [ ] **Step 5: 커밋** — `git commit -m "마무리 장면과 포장별 연출 3종"`

---

### Task 7: 작성 화면(포장 고르기, 하나 더 전하는 말, 동의 생략)

> 시작 전: PR 8이 main에 머지됐으면 `git merge origin/main`. 안 됐으면 이 Task를 미루고 Task 8부터 한다.

**Files:**
- Create: `src/components/editor/WrapPicker.tsx`
- Modify: `src/components/editor/Editor.tsx`, `PublishPanel.tsx`, `PhotoList.tsx`(고정 숫자 문구), `editor.module.css`, `src/components/editor/model.ts`, `model.test.ts`, `src/app/create/[giftId]/page.tsx`(필요하면 `publishedAssetIds` 전달)

**Interfaces:**
- Consumes: `LoadedDraft.publishedAssetIds`(Task 2), `EditorFields.wrap`(Task 1), `WRAP_IDS`.
- Produces: `needsPhotoConsent(currentAssetIds: string[], publishedAssetIds: string[]): boolean`(model.ts) — 공개본이 없으면(`publishedAssetIds.length === 0`) true, 현재 사진 중 공개본에 없는 것이 하나라도 있으면 true, 아니면 false.

- [ ] **Step 1: 테스트** — `needsPhotoConsent(["a"], []) === true`, `(["a","b"], ["a","b","c"]) === false`, `(["a","d"], ["a","b"]) === true`, `([], ["a"]) === false`.
- [ ] **Step 2: `npm test` FAIL → 구현 → PASS**
- [ ] **Step 3: UI 구현**
  - `WrapPicker`: 미리보기 화면 맨 위, `role="radiogroup"` 안에 3개 라디오(색 견본 원 + 이름). 바꾸면 `fields.wrap` 갱신 → 기존 자동 저장 경로로 저장, 미리보기 즉시 반영. 별도 안내 문구 없음.
  - 작성 탭의 "실물 선물 힌트" 구역: 제목 "하나 더 전하는 말", 라벨 "하나 더 전하는 말 (선택)", placeholder "예: 25일에 케이크 들고 갈게", help는 "주소나 비밀번호는 적지 마세요."만.
  - `PhotoList`의 "사진은 6장까지…" 같은 고정 숫자를 `LIMITS.photos.max`로.
  - `PublishPanel`: `needsConsent` prop을 받아 false면 체크박스를 숨기고 `agreed`를 true로 본다.
  - 미리보기 모드에서는 자동 넘김이 없다(Task 3 규칙)는 것을 브라우저에서 확인.
- [ ] **Step 4: 화면 확인** — 빌드 후 편집 화면(백엔드 없는 방법은 `/channel_private/design-review.md` 메모 참조) 포장 고르기·말 입력·재발행 패널 스크린샷.
- [ ] **Step 5: `npm test`, `npm run lint` PASS, 커밋** — `git commit -m "작성 화면: 포장 고르기·하나 더 전하는 말·재발행 동의 생략"`

---

### Task 8: 선물이 없는 구글 사용자 바로 작성

**Files:**
- Create: `src/app/my/auto-create.ts`, `src/app/my/auto-create.test.ts`
- Modify: `src/app/page.tsx`(로그인 사용자의 `선물 만들기` 링크를 `/my?new=1`), `src/app/my/page.tsx`

**Interfaces:**
- Produces: `shouldAutoCreate(input: { newParam: string | undefined; isAnonymous: boolean; gifts: { status: string; isExpired: boolean }[] }): boolean` — `newParam === "1"`이고 `!isAnonymous`이고 만료·중지되지 않은 선물이 0개일 때만 true.

- [ ] **Step 1: 테스트** — new=1·구글·선물 0개 → true; new 없음 → false; 익명 → false; 유효 선물 1개 → false; 만료 선물만 있음 → true.
- [ ] **Step 2: FAIL → 구현 → PASS**
- [ ] **Step 3: `/my` 페이지** — `shouldAutoCreate`가 true면 `create_gift` RPC 호출 후 `redirect(\`/create/${id}\`)`. 실패하면 목록을 그대로 보여 준다(오류를 삼키지 말고 기존 `NewGiftButton`으로 다시 시도할 수 있게). 링크는 `prefetch={false}` 유지.
- [ ] **Step 4: `npm test`, `npm run lint` PASS, 커밋** — `git commit -m "선물 없는 구글 사용자는 바로 작성 화면으로"`

---

### Task 9: 지침·문서 갱신과 전체 확인

**Files:**
- Modify: `CLAUDE.md`, `src/components/gift-renderer/README.md`, `docs/next-steps.md`, `src/app/(info)/privacy/page.tsx`("선물 힌트" → "하나 더 전하는 말"), `src/components/gift-renderer/verify-browser.mjs`(힌트 검사 → 마무리 검사)

- [ ] **Step 1: CLAUDE.md 갱신**(설계 문서 "제약"의 목록 그대로): "한 가지 크리스마스 테마" 절 → "선물 포장 3종"(테마+연출 묶음, 보내는 사람이 미리보기에서 고름, 기본 snow-night, 장면 순서는 서비스가 결정), 수신자 흐름 3·4번, 입력 표(사진 1~12장, 하나 더 전하는 말), 사진 순서 문구(PR 8 드래그 반영 여부 확인), "수신과 삭제"의 힌트 공개 문구, 제외 목록 "여러 테마와 유료·수익성 템플릿" → "유료·수익성 템플릿, 포장 외 꾸미기 설정", 완료 기준 2(12장)·5(하나 더 전하는 말). 날짜(2026-12-14 결정) 표기.
- [ ] **Step 2: 전체 확인** — `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run test:db`, `npm run build` 모두 통과. 빌드 후 3종 × (표지→사진 12장→편지→마무리) 흐름을 Playwright로 끝까지(일반 + reduced-motion + 키보드만). `wrap` 없는 기존 공개본 픽스처가 snow-night로 열리는지.
- [ ] **Step 3: 커밋·푸시·PR** — PR 본문에 배포 순서 명시: ① 운영 Supabase에 `20261214000000_wrap_photos12.sql` 적용(사용자 승인 필요) ② 적용 확인 ③ main 머지·Vercel 배포 ④ 실기기 확인(iPhone Safari, Android Chrome, 카카오톡 인앱 × 3종).
