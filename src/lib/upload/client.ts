"use client";

// 편집기에서 사진 한 장을 올리는 흐름(브라우저 전용).
// 1) 1차 검사 → 2) 업로드 자리·서명 URL 받기 → 3) 원본을 Storage에 직접 PUT(진행률) → 4) 서버 처리 요청
// 실패하면 PhotoFailure로 돌려준다. 예외를 밖으로 던지지 않는다(취소 제외).
// 재시도는 같은 File로 이 함수를 다시 부르면 된다(새 업로드 자리를 만든다).
import { isPhotoFailureCode, photoFailure, type PhotoFailure } from "./messages";
import { precheckPhoto } from "./precheck";

export type UploadStage = "uploading" | "processing";

export type UploadPhotoResult =
  | { ok: true; assetId: string; width: number; height: number }
  | { ok: false; failure: PhotoFailure }
  | { ok: false; aborted: true }
  | { ok: false; apiError: { status: number; code: string; message: string } };

export type UploadPhotoOptions = {
  /** 이미 입력에 있는 다른 사진들의 원본 크기 합 */
  otherBytes: number;
  onStage?: (stage: UploadStage) => void;
  /** 원본 전송 진행률 0~1 */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

async function readBody(response: Response): Promise<Record<string, unknown>> {
  try {
    const value = await response.json();
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function toResult(status: number, body: Record<string, unknown>): UploadPhotoResult {
  if (isPhotoFailureCode(body.code)) return { ok: false, failure: photoFailure(body.code) };
  return {
    ok: false,
    apiError: {
      status,
      code: typeof body.code === "string" ? body.code : "server_error",
      message: typeof body.message === "string" ? body.message : photoFailure("server_error").message,
    },
  };
}

function putOriginal(url: string, file: File, mime: string, options: UploadPhotoOptions): Promise<"ok" | "failed" | "aborted"> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", mime);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) options.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300 ? "ok" : "failed");
    xhr.onerror = () => resolve("failed");
    xhr.ontimeout = () => resolve("failed");
    xhr.onabort = () => resolve("aborted");
    options.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export async function uploadPhoto(giftId: string, file: File, options: UploadPhotoOptions): Promise<UploadPhotoResult> {
  const checked = precheckPhoto(file, options.otherBytes);
  if (!checked.ok) return { ok: false, failure: photoFailure(checked.code) };

  try {
    options.onStage?.("uploading");
    const created = await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ giftId, mime: checked.mime, bytes: file.size }),
      signal: options.signal,
    });
    const createdBody = await readBody(created);
    if (!created.ok) return toResult(created.status, createdBody);
    const assetId = createdBody.assetId;
    const uploadUrl = createdBody.uploadUrl;
    if (typeof assetId !== "string" || typeof uploadUrl !== "string") return { ok: false, failure: photoFailure("server_error") };

    const put = await putOriginal(uploadUrl, file, checked.mime, options);
    if (put === "aborted") return { ok: false, aborted: true };
    if (put === "failed") return { ok: false, failure: photoFailure("upload_failed") };

    options.onStage?.("processing");
    const processed = await fetch(`/api/assets/${assetId}/process`, { method: "POST", signal: options.signal });
    const body = await readBody(processed);
    if (!processed.ok) return toResult(processed.status, body);
    if (body.state === "ready" && typeof body.width === "number" && typeof body.height === "number") {
      return { ok: true, assetId, width: body.width, height: body.height };
    }
    return toResult(processed.status, body);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return { ok: false, aborted: true };
    return { ok: false, failure: photoFailure("upload_failed") };
  }
}

/** 편집기·미리보기에서 쓰는 제작자 전용 사진 주소 */
export function ownerImageUrl(assetId: string): string {
  return `/api/assets/${assetId}/image`;
}

/** 편집기 사진 목록(작은 칸)용 썸네일 주소 */
export function ownerThumbnailUrl(assetId: string): string {
  return `/api/assets/${assetId}/image?size=thumb`;
}
