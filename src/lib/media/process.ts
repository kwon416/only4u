// 서버 전용: 업로드된 사진을 검증·재인코딩한다. 브라우저에서 가져오지 않는다.
import sharp, { type Sharp } from "sharp";
import type { ProcessPhoto, ProcessPhotoResult } from "./types.ts";

const MAX_BYTES = 15 * 1024 * 1024;
const TARGET_BYTES = 320 * 1024;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function sourceMime(input: Buffer) {
  if (input.length >= 3 && input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff) {
    return "image/jpeg" as const;
  }
  if (input.subarray(0, 8).equals(PNG_SIGNATURE)) return "image/png" as const;
  if (
    input.length >= 12 &&
    input.toString("latin1", 0, 4) === "RIFF" &&
    input.toString("latin1", 8, 12) === "WEBP"
  ) {
    return "image/webp" as const;
  }
  return undefined;
}

function isAnimatedWebp(input: Buffer): boolean {
  // 페이지 수뿐 아니라 컨테이너 플래그로 단일 프레임 애니메이션도 거부한다.
  for (let offset = 12; offset + 8 <= input.length; ) {
    const chunk = input.toString("latin1", offset, offset + 4);
    const size = input.readUInt32LE(offset + 4);
    if (chunk === "ANIM" || chunk === "ANMF") return true;
    if (chunk === "VP8X" && size >= 1 && offset + 8 < input.length && (input[offset + 8] & 2) !== 0) {
      return true;
    }
    offset += 8 + size + (size % 2);
  }
  return false;
}

const THUMBNAIL_EDGE = 192;

/** 편집기 목록(56px 칸)용 썸네일. 이미 검증·축소된 표시용 WebP에서 만든다. */
export async function makeThumbnail(display: Buffer): Promise<Buffer> {
  return sharp(display, { limitInputPixels: 4_000_000 })
    .resize({ width: THUMBNAIL_EDGE, height: THUMBNAIL_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 70 })
    .toBuffer();
}

export const processPhoto: ProcessPhoto = async (input, options = {}) => {
  const started = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let image: Sharp | undefined;
  let stopped = false;
  const timeoutError = new Error("사진 처리 시간이 초과됐어요. 다시 시도해 주세요.");

  try {
    if (input.length > MAX_BYTES) return { ok: false, code: "too_large" };
    const mime = sourceMime(input);
    if (!mime || (mime === "image/webp" && isAnimatedWebp(input))) {
      return { ok: false, code: "unsupported_type" };
    }

    const { maxPixels = 40_000_000, maxEdge = 1600, timeoutMs = 30_000 } = options;
    if (
      !Number.isSafeInteger(maxPixels) || maxPixels < 1 ||
      !Number.isSafeInteger(maxEdge) || maxEdge < 1 ||
      !Number.isFinite(timeoutMs) || timeoutMs < 0 || timeoutMs > 2_147_483_647
    ) {
      return { ok: false, code: "decode_failed" };
    }

    const remaining = () => {
      const ms = timeoutMs - (performance.now() - started);
      if (stopped || ms <= 0) throw timeoutError;
      return ms;
    };

    const convert = async (): Promise<ProcessPhotoResult> => {
      remaining();
      image = sharp(input, { limitInputPixels: maxPixels, failOn: "warning" });
      // metadata()는 픽셀을 디코딩하지 않는다. 디코더에도 같은 픽셀 제한을 둔다.
      const metadata = await image.metadata();
      remaining();
      if (!metadata.width || !metadata.height) return { ok: false, code: "decode_failed" };
      if (metadata.width * metadata.height > maxPixels) return { ok: false, code: "too_many_pixels" };
      if ((metadata.pages ?? 1) > 1) return { ok: false, code: "unsupported_type" };

      image.rotate().resize({
        width: maxEdge,
        height: maxEdge,
        fit: "inside",
        withoutEnlargement: true,
      }).toColourspace("srgb");
      // sharp는 기본적으로 EXIF·GPS·ICC·XMP를 보존하지 않는다.
      for (const quality of [80, 75, 70, 65, 60]) {
        // JS 타이머는 메타데이터·대기·재시도 전체를, native 제한은 실제 연산을 제한한다.
        image.timeout({ seconds: Math.ceil(remaining() / 1000) });
        const { data, info } = await image.webp({ quality }).toBuffer({ resolveWithObject: true });
        remaining();
        if (data.length <= TARGET_BYTES || quality === 60) {
          return { ok: true, data, mime: "image/webp", width: info.width, height: info.height, sourceMime: mime };
        }
      }
      return { ok: false, code: "decode_failed" };
    };

    const timeout = new Promise<ProcessPhotoResult>((_, reject) => {
      timer = setTimeout(() => reject(timeoutError), Math.max(0, remaining()));
    });
    return await Promise.race([convert(), timeout]);
  } catch (error) {
    if (error === timeoutError || (error instanceof Error && /timeout/i.test(error.message))) {
      return { ok: false, code: "timeout" };
    }
    if (error instanceof Error && /exceeds pixel limit/i.test(error.message)) {
      return { ok: false, code: "too_many_pixels" };
    }
    return { ok: false, code: "decode_failed" };
  } finally {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    image?.destroy();
  }
};
