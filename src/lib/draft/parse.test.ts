import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseDraftDocument } from "./parse.ts";
import { emptyDraft } from "./types.ts";

const example = JSON.parse(readFileSync(new URL("../../../docs/gift-draft.example.json", import.meta.url), "utf8"));
const clone = () => structuredClone(example);

test("예시 문서와 빈 초안 통과", () => {
  assert.equal(parseDraftDocument(example).ok, true);
  assert.equal(parseDraftDocument(emptyDraft()).ok, true);
});

test("NFD 한글은 NFC로 정규화되고 UUID는 소문자로", () => {
  const d = clone();
  d.recipientName = "눈사람".normalize("NFD");
  d.photos[0].id = d.photos[0].id.toUpperCase();
  const r = parseDraftDocument(d);
  assert.ok(r.ok);
  assert.equal(r.value.recipientName, "눈사람");
  assert.equal(r.value.photos[0].id, example.photos[0].id);
});

const rejects: [string, (d: Record<string, unknown> & { photos: Record<string, unknown>[] }) => unknown, string][] = [
  ["알 수 없는 필드", (d) => ({ ...d, html: "<b>" }), ""],
  ["필드 누락", (d) => { delete d.giftHint; return d; }, ""],
  ["옛 렌더러", (d) => ({ ...d, rendererVersion: "gift-v1" }), "rendererVersion"],
  ["숫자 별명", (d) => ({ ...d, senderName: 3 }), "senderName"],
  ["사진 13장", (d) => ({ ...d, photos: Array(13).fill(d.photos[0]) }), "photos"],
  ["모르는 포장", (d) => ({ ...d, wrap: "pink" }), "wrap"],
  ["사진에 crop 필드", (d) => { d.photos[0].crop = {}; return d; }, "photos.0"],
  ["잘못된 UUID", (d) => { d.photos[1].assetId = "1"; return d; }, "photos.1.assetId"],
  ["편지 전송 상한 초과", (d) => ({ ...d, letter: "가".repeat(64001) }), "letter"],
  ["배열 문서", () => [], ""],
  ["null", () => null, ""],
];

for (const [label, mutate, path] of rejects) {
  test(`거부: ${label}`, () => {
    const r = parseDraftDocument(mutate(clone()));
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.path, path);
  });
}

test("포장: 없는 기존 문서는 snow-night, 있으면 그대로", () => {
  const old = clone();
  delete old.wrap;
  const r = parseDraftDocument(old);
  assert.ok(r.ok);
  assert.equal(r.value.wrap, "snow-night");
  const r2 = parseDraftDocument({ ...clone(), wrap: "fireplace" });
  assert.ok(r2.ok);
  assert.equal(r2.value.wrap, "fireplace");
});

test("사진 12장 통과", () => {
  const d = clone();
  const r = parseDraftDocument({ ...d, photos: Array(12).fill(d.photos[0]) });
  assert.equal(r.ok, true);
});
