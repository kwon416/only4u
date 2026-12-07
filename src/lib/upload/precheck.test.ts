import { test } from "node:test";
import assert from "node:assert/strict";
import { precheckPhoto } from "./precheck.ts";
import { photoFailure } from "./messages.ts";

const MB = 1024 * 1024;

test("JPG·PNG·WebP는 통과한다", () => {
  assert.deepEqual(precheckPhoto({ name: "a.jpg", type: "image/jpeg", size: 1000 }, 0), { ok: true, mime: "image/jpeg" });
  assert.deepEqual(precheckPhoto({ name: "a.png", type: "image/png", size: 1000 }, 0), { ok: true, mime: "image/png" });
  assert.deepEqual(precheckPhoto({ name: "a.webp", type: "image/webp", size: 1000 }, 0), { ok: true, mime: "image/webp" });
});

test("형식이 비어 있으면 확장자로 판단한다", () => {
  assert.deepEqual(precheckPhoto({ name: "사진.JPEG", type: "", size: 1000 }, 0), { ok: true, mime: "image/jpeg" });
  assert.deepEqual(precheckPhoto({ name: "photo.heic", type: "", size: 1000 }, 0), { ok: false, code: "unsupported_type" });
  assert.deepEqual(precheckPhoto({ name: "noext", type: "", size: 1000 }, 0), { ok: false, code: "unsupported_type" });
});

test("HEIC·GIF·SVG·PDF·영상은 바로 거부한다", () => {
  for (const [name, type] of [
    ["a.heic", "image/heic"],
    ["a.gif", "image/gif"],
    ["a.svg", "image/svg+xml"],
    ["a.pdf", "application/pdf"],
    ["a.mp4", "video/mp4"],
    ["a.jpg", "image/heic"],
  ]) {
    assert.deepEqual(precheckPhoto({ name, type, size: 1000 }, 0), { ok: false, code: "unsupported_type" }, name);
  }
});

test("장당 15MB, 합계 60MB를 넘으면 거부한다", () => {
  assert.equal(precheckPhoto({ name: "a.jpg", type: "image/jpeg", size: 15 * MB }, 0).ok, true);
  assert.deepEqual(precheckPhoto({ name: "a.jpg", type: "image/jpeg", size: 15 * MB + 1 }, 0), { ok: false, code: "too_large" });
  assert.equal(precheckPhoto({ name: "a.jpg", type: "image/jpeg", size: 15 * MB }, 45 * MB).ok, true);
  assert.deepEqual(precheckPhoto({ name: "a.jpg", type: "image/jpeg", size: 1 }, 60 * MB), { ok: false, code: "total_too_large" });
  assert.deepEqual(precheckPhoto({ name: "a.jpg", type: "image/jpeg", size: 0 }, 0), { ok: false, code: "decode_failed" });
});

test("실패 안내는 한국어 문구와 다음 행동을 준다", () => {
  const f = photoFailure("unsupported_type");
  assert.equal(f.next, "reselect");
  assert.match(f.message, /JPG·PNG·WebP/);
  assert.equal(photoFailure("upload_failed").next, "retry");
});
