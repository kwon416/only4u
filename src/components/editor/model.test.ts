import { test } from "node:test";
import assert from "node:assert/strict";
import { precheckPhoto } from "../../lib/upload/precheck.ts";
import {
  draftFromFields,
  fieldsFromDraft,
  movePhoto,
  needsPhotoConsent,
  remainingPhotoSlots,
  renderGiftFromFields,
  restorePhoto,
  sessionBytes,
  textForCopy,
  type EditorFields,
  type PhotoItem,
} from "./model.ts";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function item(id: string, assetId: string | null, extra: Partial<PhotoItem> = {}): PhotoItem {
  return { id, assetId, width: 800, height: 600, caption: "", bytes: 0, upload: null, missing: false, ...extra };
}

test("초안 → 화면: 처리 완료 사진은 크기, 찾을 수 없는 사진은 missing", () => {
  const f = fieldsFromDraft(
    {
      schemaVersion: 1,
      rendererVersion: "xmas-v1",
      recipientName: "눈사람",
      senderName: "루돌프",
      letter: "편지",
      giftHint: "",
      wrap: "snow-night",
      photos: [
        { id: "p1", assetId: A, caption: "트리 🎄" },
        { id: "p2", assetId: B, caption: "" },
      ],
    },
    { [A]: { state: "ready", width: 1600, height: 1067 } },
  );
  assert.equal(f.photos[0].width, 1600);
  assert.equal(f.photos[0].missing, false);
  assert.equal(f.photos[1].missing, true);
});

test("화면 → 초안: 업로드 중인 새 사진은 빼고, 교체 중인 사진은 기존 사진으로 유지", () => {
  const fields: EditorFields = {
    recipientName: "눈사람",
    senderName: "루돌프",
    letter: "줄1\n줄2",
    giftHint: "",
    wrap: "snow-night",
    photos: [
      item("p1", A, { caption: "설명" }),
      item("p2", null, { upload: { stage: "uploading", progress: 0.5, file: null, failure: null } }),
      item("p3", B, { upload: { stage: "processing", progress: 1, file: null, failure: null } }),
    ],
  };
  const doc = draftFromFields(fields);
  assert.deepEqual(doc.photos, [
    { id: "p1", assetId: A, caption: "설명" },
    { id: "p3", assetId: B, caption: "" },
  ]);
  assert.equal(doc.letter, "줄1\n줄2");
  assert.equal(doc.rendererVersion, "xmas-v1");
});

test("미리보기는 크기를 아는 처리 완료 사진만, 제작자 전용 주소로", () => {
  const g = renderGiftFromFields(
    {
      recipientName: "a",
      senderName: "b",
      letter: "c",
      giftHint: "d",
      wrap: "snow-night",
      photos: [item("p1", A), item("p2", B, { missing: true }), item("p3", null)],
    },
    (id) => `/api/assets/${id}/image`,
  );
  assert.deepEqual(g.photos.map((p) => p.src), [`/api/assets/${A}/image`]);
});

test("사진 순서 위·아래 이동과 경계", () => {
  const ps = [item("1", A), item("2", B), item("3", null)];
  assert.deepEqual(movePhoto(ps, 0, 1).map((p) => p.id), ["2", "1", "3"]);
  assert.deepEqual(movePhoto(ps, 2, -1).map((p) => p.id), ["1", "3", "2"]);
  assert.equal(movePhoto(ps, 0, -1), ps);
  assert.equal(movePhoto(ps, 2, 1), ps);
  assert.equal(remainingPhotoSlots(ps), 9);
});

test("충돌 시 복사할 글에 별명·설명·편지·힌트가 들어간다", () => {
  const t = textForCopy({
    recipientName: "눈사람",
    senderName: "루돌프",
    letter: "메리 크리스마스",
    giftHint: "신발장",
    wrap: "snow-night",
    photos: [item("1", A, { caption: "트리" })],
  });
  assert.match(t, /받는 사람: 눈사람/);
  assert.match(t, /사진 1 설명: 트리/);
  assert.match(t, /메리 크리스마스/);
  assert.match(t, /하나 더 전하는 말: 신발장/);
});

test("포장은 초안 → 화면 → 초안·렌더러로 그대로 이어진다", () => {
  const f = fieldsFromDraft(
    { schemaVersion: 1, rendererVersion: "xmas-v1", recipientName: "", senderName: "", letter: "", giftHint: "", photos: [], wrap: "fireplace" },
    {},
  );
  assert.equal(f.wrap, "fireplace");
  assert.equal(draftFromFields(f).wrap, "fireplace");
  assert.equal(renderGiftFromFields(f, (id) => id).wrap, "fireplace");
});

test("사진 사용 동의: 첫 발행이거나 공개본에 없던 사진이 있을 때만 다시 묻는다", () => {
  assert.equal(needsPhotoConsent(["a"], []), true);
  assert.equal(needsPhotoConsent(["a", "b"], ["a", "b", "c"]), false);
  assert.equal(needsPhotoConsent(["a", "d"], ["a", "b"]), true);
  assert.equal(needsPhotoConsent([], ["a"]), false);
});

test("다시 연 초안: 서버에 기록된 원본 크기로 합계 60MB를 계속 검사한다", () => {
  const MiB = 1024 * 1024;
  const ids = ["c1", "c2", "c3", "c4"].map((c) => `${c}cccccc-cccc-4ccc-8ccc-cccccccccccc`);
  const f = fieldsFromDraft(
    {
      schemaVersion: 1,
      rendererVersion: "xmas-v1",
      recipientName: "",
      senderName: "",
      letter: "",
      giftHint: "",
      wrap: "snow-night",
      photos: ids.map((assetId, i) => ({ id: `p${i}`, assetId, caption: "" })),
    },
    Object.fromEntries(ids.map((id) => [id, { state: "ready", width: 800, height: 600, bytes: 13 * MiB }])),
  );
  assert.equal(sessionBytes(f.photos), 52 * MiB);
  const file = (size: number) => ({ name: "합성.jpg", type: "image/jpeg", size });
  // 남은 8MiB 정확히는 통과, 1바이트 넘으면 거부
  assert.equal(precheckPhoto(file(8 * MiB), sessionBytes(f.photos)).ok, true);
  assert.deepEqual(precheckPhoto(file(8 * MiB + 1), sessionBytes(f.photos)), { ok: false, code: "total_too_large" });
  // 한 장을 빼면 그만큼 다시 올릴 수 있다
  assert.equal(precheckPhoto(file(13 * MiB), sessionBytes(f.photos.slice(1))).ok, true);
  // 크기를 모르는 예전 응답(bytes 없음)은 0으로 둔다
  assert.equal(fieldsFromDraft({ ...draftFor(ids[0]) }, { [ids[0]]: { state: "ready", width: 1, height: 1 } }).photos[0].bytes, 0);
});

function draftFor(assetId: string) {
  return {
    schemaVersion: 1 as const,
    rendererVersion: "xmas-v1" as const,
    recipientName: "",
    senderName: "",
    letter: "",
    giftHint: "",
    wrap: "snow-night" as const,
    photos: [{ id: "p0", assetId, caption: "" }],
  };
}

test("뺀 사진은 원래 자리로 되돌리고, 이미 있거나 가득 차면 되돌리지 않는다", () => {
  const photo = (id: string, bytes = 1): PhotoItem => ({ id, assetId: id, width: 1, height: 1, caption: `${id} 설명`, bytes, upload: null, missing: false });
  const [a, b, c] = [photo("a"), photo("b"), photo("c")];
  assert.deepEqual(restorePhoto([a, c], b, 1)?.map((p) => p.id), ["a", "b", "c"]);
  assert.equal(restorePhoto([a, c], b, 1)?.[1].caption, "b 설명");
  assert.deepEqual(restorePhoto([a], c, 5)?.map((p) => p.id), ["a", "c"]);
  assert.equal(restorePhoto([a, b], b, 1), null);
  assert.equal(restorePhoto(Array.from({ length: 12 }, (_, i) => photo(`p${i}`)), a, 0), null);
  assert.equal(restorePhoto([photo("big", 60 * 1024 * 1024)], a, 0), null);
});
