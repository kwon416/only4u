import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { makeThumbnail, processPhoto } from "./process.ts";

function picture(width = 2400, height = 1200) {
  return sharp({ create: { width, height, channels: 3, background: "#326854" } });
}

function noise(width: number, height: number) {
  const data = Buffer.alloc(width * height * 3);
  let state = 123456789;
  for (let i = 0; i < data.length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    data[i] = state & 255;
  }
  return sharp(data, { raw: { width, height, channels: 3 } });
}

for (const format of ["jpeg", "png", "webp"] as const) {
  test(`${format}: WebP 변환·1600px 제한·비율 유지`, async () => {
    const input = await picture().toFormat(format).toBuffer();
    const result = await processPhoto(input);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.sourceMime, `image/${format}`);
    assert.equal(result.mime, "image/webp");
    assert.equal(result.width, 1600);
    assert.equal(result.height, 800);
    const output = await sharp(result.data).metadata();
    assert.equal(output.format, "webp");
    assert.equal(output.width, result.width);
    assert.equal(output.height, result.height);
    assert.equal(output.space, "srgb");
  });
}

test("작은 사진은 확대하지 않고 세로 사진도 원본 비율을 유지한다", async () => {
  for (const [width, height, expectedWidth, expectedHeight] of [[80, 120, 80, 120], [1200, 2400, 800, 1600]]) {
    const result = await processPhoto(await picture(width, height).png().toBuffer());
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual([result.width, result.height], [expectedWidth, expectedHeight]);
  }
});

test("maxEdge 옵션으로 긴 변을 더 작게 제한한다", async () => {
  const result = await processPhoto(await picture().jpeg().toBuffer(), { maxEdge: 400 });
  assert.equal(result.ok, true);
  if (result.ok) assert.deepEqual([result.width, result.height], [400, 200]);
});

test("EXIF 방향 6을 보정한 뒤 방향 정보를 제거한다", async () => {
  const input = await picture(400, 200).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  assert.equal((await sharp(input).metadata()).orientation, 6);
  const result = await processPhoto(input);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual([result.width, result.height], [200, 400]);
  assert.equal((await sharp(result.data).metadata()).orientation, undefined);
});

test("GPS EXIF·ICC·XMP가 있는 JPEG의 메타데이터를 제거한다", async () => {
  const input = await picture(200, 100).withMetadata().withExif({
    IFD0: { Artist: "synthetic-test" },
    IFD3: {
      GPSLatitudeRef: "N", GPSLatitude: "37/1 30/1 0/1",
      GPSLongitudeRef: "E", GPSLongitude: "127/1 0/1 0/1",
    },
  }).withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/">synthetic-test</x:xmpmeta>').jpeg().toBuffer();
  const before = await sharp(input).metadata();
  assert.ok(before.exif);
  assert.ok(before.icc);
  assert.ok(before.xmp);
  // EXIF의 GPS IFD 포인터(0x8825)가 실제로 기록됐는지도 확인한다.
  assert.ok(before.exif.includes(Buffer.from([0x25, 0x88])) || before.exif.includes(Buffer.from([0x88, 0x25])));
  const result = await processPhoto(input);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const after = await sharp(result.data).metadata();
  assert.equal(after.exif, undefined);
  assert.equal(after.icc, undefined);
  assert.equal(after.xmp, undefined);
});

test("투명 PNG는 변환 후에도 투명도를 유지한다", async () => {
  const input = await sharp({ create: {
    width: 20, height: 10, channels: 4, background: { r: 20, g: 40, b: 60, alpha: 0.5 },
  } }).png().toBuffer();
  const result = await processPhoto(input);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal((await sharp(result.data).metadata()).hasAlpha, true);
});

test("GIF·SVG·PDF·HEIC·임의 바이트·빈 입력은 지원하지 않는다", async () => {
  const inputs = [
    await picture(10, 10).gif().toBuffer(),
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'),
    Buffer.from("%PDF-1.7\n"),
    Buffer.from([0, 0, 0, 24, ...Buffer.from("ftypheic")]),
    Buffer.from([0, 1, 2, 3]), Buffer.alloc(0),
    // ascii 디코딩 시 상위 비트가 제거돼 RIFF로 오인될 수 있는 가짜 헤더.
    Buffer.from([0xd2, 0xc9, 0xc6, 0xc6, 0, 0, 0, 0, ...Buffer.from("WEBP")]),
  ];
  for (const input of inputs) {
    assert.deepEqual(await processPhoto(input), { ok: false, code: "unsupported_type" });
  }
});

test("애니메이션 WebP는 첫 프레임만 처리하지 않고 거부한다", async () => {
  const frames = Buffer.alloc(20 * 40 * 3);
  frames.fill(255, 20 * 20 * 3);
  const input = await sharp(frames, { raw: {
    width: 20, height: 40, pageHeight: 20, channels: 3,
  } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
  assert.equal((await sharp(input).metadata()).pages, 2);
  assert.deepEqual(await processPhoto(input), { ok: false, code: "unsupported_type" });
});

test("애니메이션 플래그만 있는 WebP도 거부한다", async () => {
  const input = Buffer.alloc(30);
  input.write("RIFF", 0);
  input.writeUInt32LE(22, 4);
  input.write("WEBPVP8X", 8);
  input.writeUInt32LE(10, 16);
  input[20] = 2;
  assert.deepEqual(await processPhoto(input), { ok: false, code: "unsupported_type" });
});

test("헤더는 읽히지만 픽셀 데이터가 잘린 JPEG는 decode_failed", async () => {
  const input = await noise(100, 100).jpeg().toBuffer();
  const truncated = input.subarray(0, Math.floor(input.length / 2));
  assert.equal((await sharp(truncated).metadata()).width, 100);
  assert.deepEqual(await processPhoto(truncated), { ok: false, code: "decode_failed" });
});

test("허용 시그니처만 있고 내용이 손상된 파일은 decode_failed", async () => {
  for (const input of [Buffer.from([0xff, 0xd8, 0xff]), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from("RIFF\0\0\0\0WEBP")]) {
    assert.deepEqual(await processPhoto(input), { ok: false, code: "decode_failed" });
  }
});

test("JPEG·PNG·WebP 모두 maxPixels 초과 시 디코딩 전에 거부한다", async () => {
  for (const format of ["jpeg", "png", "webp"] as const) {
    const input = await picture(200, 100).toFormat(format).toBuffer();
    assert.deepEqual(await processPhoto(input, { maxPixels: 19_999 }), { ok: false, code: "too_many_pixels" });
    assert.equal((await processPhoto(input, { maxPixels: 20_000 })).ok, true);
  }
});

test("기본 픽셀 제한 4천만을 초과하는 PNG 헤더를 거부한다", async () => {
  // 픽셀은 생성하지 않고 PNG 헤더만 큰 이미지로 선언한다.
  const input = await picture(1, 1).png().toBuffer();
  input.writeUInt32BE(10_000, 16);
  input.writeUInt32BE(4_001, 20);
  let crc = 0xffffffff;
  for (const byte of input.subarray(12, 29)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  input.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 29);
  assert.deepEqual(await processPhoto(input), { ok: false, code: "too_many_pixels" });
});

test("15MB+1바이트는 형식 검사보다 먼저 거부하고 정확히 15MB는 허용한다", async () => {
  assert.deepEqual(await processPhoto(Buffer.alloc(15 * 1024 * 1024 + 1)), { ok: false, code: "too_large" });
  const input = Buffer.alloc(15 * 1024 * 1024);
  (await picture(20, 10).jpeg().toBuffer()).copy(input);
  assert.equal((await processPhoto(input)).ok, true);
});

test("처리 제한이 0ms이면 예외 없이 timeout을 반환한다", async () => {
  const input = await picture(20, 10).png().toBuffer();
  assert.deepEqual(await processPhoto(input, { timeoutMs: 0 }), { ok: false, code: "timeout" });
});

test("메타데이터 대기 중에도 전체 시간 제한이 적용된다", async (context) => {
  const input = await picture(20, 10).png().toBuffer();
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const pending = processPhoto(input);
  context.mock.timers.tick(30_000);
  assert.deepEqual(await pending, { ok: false, code: "timeout" });
});

test("320KB를 넘으면 품질을 60까지 낮추고 여전히 큰 결과도 반환한다", async () => {
  const input = await noise(1600, 1600).png().toBuffer();
  const expected = await sharp(input).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).toColourspace("srgb").webp({ quality: 60 }).toBuffer();
  assert.ok(expected.length > 320 * 1024);
  const result = await processPhoto(input);
  assert.equal(result.ok, true);
  if (result.ok) assert.deepEqual(result.data, expected);
});

test("품질을 낮춰 320KB 이하가 되면 그 결과를 반환한다", async () => {
  const input = await noise(720, 720).png().toBuffer();
  const original = await sharp(input).webp({ quality: 80 }).toBuffer();
  const expected = await sharp(input).webp({ quality: 75 }).toBuffer();
  assert.ok(original.length > 320 * 1024);
  assert.ok(expected.length <= 320 * 1024);
  const result = await processPhoto(input);
  assert.equal(result.ok, true);
  if (result.ok) assert.deepEqual(result.data, expected);
});

test("잘못된 옵션도 예외를 밖으로 던지지 않는다", async () => {
  const input = await picture(20, 10).png().toBuffer();
  for (const options of [{ maxPixels: 0 }, { maxPixels: NaN }, { maxEdge: -1 }, { timeoutMs: Infinity }]) {
    assert.deepEqual(await processPhoto(input, options), { ok: false, code: "decode_failed" });
  }
});

test("편집기 썸네일은 긴 변 192px 이하의 작은 WebP다", async () => {
  const display = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#7a4" } }).webp().toBuffer();
  const thumb = await makeThumbnail(display);
  const meta = await sharp(thumb).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.width, 192);
  assert.equal(meta.height, 108);
});
