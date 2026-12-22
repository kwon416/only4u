import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { makeThumbnail, processPhoto } from "@/lib/media/process";
import { PHOTO_FILE } from "@/lib/draft/limits";
import { displayPath, PHOTO_BUCKET, thumbnailPath } from "./paths";
import type { PhotoFailureCode } from "./messages";

// 업로드된 원본 한 장을 처리한다.
// 원본 검사·재인코딩(X2) → 표시용 WebP 저장 → 결과 기록 → 원본 즉시 삭제.
// 사진 내용·파일명·경로는 로그에 남기지 않는다(오류 코드만).

export type ProcessAssetOutcome =
  | { kind: "ready"; width: number; height: number }
  | { kind: "rejected"; code: PhotoFailureCode }
  | { kind: "db_error"; error: { code?: string; details?: string; message?: string } };

type DbError = { code?: string; details?: string; message?: string };

async function removeOriginal(ownerId: string, assetId: string, originalPath: string) {
  const db = createAdminClient();
  const { error } = await db.storage.from(PHOTO_BUCKET).remove([originalPath]);
  if (error) {
    // 지우지 못한 원본은 정리 작업(W7)이 original_deleted_at이 비어 있는 것을 찾아 지운다.
    console.error("[process_asset] original remove failed");
    return;
  }
  await db.rpc("mark_asset_original_deleted", { p_owner: ownerId, p_asset_id: assetId });
}

async function finish(
  ownerId: string,
  assetId: string,
  result: { display: string; width: number; height: number; bytes: number; originalBytes: number } | { failure: PhotoFailureCode },
): Promise<DbError | null> {
  const db = createAdminClient();
  const asset = { p_owner: ownerId, p_asset_id: assetId };
  const { error } = "display" in result
    ? await db.rpc("finish_measured_asset", {
        ...asset,
        p_display_path: result.display,
        p_width: result.width,
        p_height: result.height,
        p_display_bytes: result.bytes,
        p_original_bytes: result.originalBytes,
      })
    : await db.rpc("finish_asset_processing", {
        ...asset,
        p_display_path: null,
        p_width: null,
        p_height: null,
        p_display_bytes: null,
        p_failure_code: result.failure,
      });
  return error;
}

export async function processUploadedAsset(ownerId: string, assetId: string): Promise<ProcessAssetOutcome> {
  const db = createAdminClient();
  const begun = await db.rpc("begin_asset_processing", { p_owner: ownerId, p_asset_id: assetId });
  if (begun.error) return { kind: "db_error", error: begun.error };
  const row = Array.isArray(begun.data) ? begun.data[0] : null;
  if (!row) return { kind: "db_error", error: { code: "O4404" } };
  const giftId: string = row.gift_id;
  const originalPath: string = row.original_path;

  const reject = async (code: PhotoFailureCode): Promise<ProcessAssetOutcome> => {
    const error = await finish(ownerId, assetId, { failure: code });
    await removeOriginal(ownerId, assetId, originalPath);
    return error ? { kind: "db_error", error } : { kind: "rejected", code };
  };

  const downloaded = await db.storage.from(PHOTO_BUCKET).download(originalPath);
  if (downloaded.error || !downloaded.data) {
    // 업로드가 끝나지 않았거나 파일이 없다.
    return reject("upload_missing");
  }
  if (downloaded.data.size > PHOTO_FILE.maxBytesPerFile) return reject("too_large");

  const input = Buffer.from(await downloaded.data.arrayBuffer());
  const processed = await processPhoto(input, { maxPixels: PHOTO_FILE.maxDecodedPixels });
  if (!processed.ok) return reject(processed.code);

  const display = displayPath(giftId, assetId);
  const uploaded = await db.storage.from(PHOTO_BUCKET).upload(display, processed.data, {
    contentType: "image/webp",
    upsert: true,
    cacheControl: "0",
  });
  if (uploaded.error) {
    console.error("[process_asset] display upload failed");
    return reject("server_error");
  }
  // 썸네일은 없어도 편집기가 표시용 사진으로 대신 보여 주므로 실패해도 진행한다.
  const thumbnail = thumbnailPath(display);
  try {
    const thumbUploaded = await db.storage.from(PHOTO_BUCKET).upload(thumbnail, await makeThumbnail(processed.data), {
      contentType: "image/webp",
      upsert: true,
      cacheControl: "0",
    });
    if (thumbUploaded.error) console.error("[process_asset] thumbnail upload failed");
  } catch {
    console.error("[process_asset] thumbnail failed");
  }

  const error = await finish(ownerId, assetId, {
    display,
    width: processed.width,
    height: processed.height,
    bytes: processed.data.length,
    originalBytes: input.byteLength,
  });
  if (error) {
    // 기록하지 못한 표시용 파일은 남기지 않는다(그 사이 선물이 삭제된 경우 포함).
    await db.storage.from(PHOTO_BUCKET).remove([display, thumbnail]);
    await removeOriginal(ownerId, assetId, originalPath);
    return { kind: "db_error", error };
  }
  await removeOriginal(ownerId, assetId, originalPath);
  return { kind: "ready", width: processed.width, height: processed.height };
}
