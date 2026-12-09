"use client";

import { useEffect, useRef } from "react";
import { ownerImageUrl } from "@/lib/upload/client";
import { PHOTO_ACCEPT } from "@/lib/upload/precheck";
import { LIMITS } from "@/lib/draft/limits";
import type { PhotoItem } from "./model";
import { TextField } from "./TextField";
import styles from "./editor.module.css";

type Props = {
  photos: PhotoItem[];
  onAddFiles: (files: File[]) => void;
  onReplace: (id: string, file: File) => void;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onCaption: (id: string, caption: string) => void;
  selectMessages: string[];
};

// 순서를 바꾸면 행이 옮겨져 포커스가 사라지므로, 옮긴 사진의 같은 방향 버튼(끝에 닿았으면 반대 방향)으로 포커스를 돌려준다.
function moveAndKeepFocus(onMove: Props["onMove"], index: number, delta: -1 | 1, id: string) {
  onMove(index, delta);
  requestAnimationFrame(() => {
    const same = document.querySelector<HTMLButtonElement>(`[data-move="${id}:${delta < 0 ? "up" : "down"}"]`);
    const other = document.querySelector<HTMLButtonElement>(`[data-move="${id}:${delta < 0 ? "down" : "up"}"]`);
    (same && !same.disabled ? same : other)?.focus();
  });
}

function stageText(item: PhotoItem): string | null {
  const u = item.upload;
  if (!u) return null;
  if (u.stage === "uploading") return `올리는 중 ${Math.round(u.progress * 100)}%`;
  if (u.stage === "processing") return "사진 정리하는 중…";
  return null;
}

function LocalThumbnail({ file, label }: { file: File; label: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = ref.current;
    const url = URL.createObjectURL(file);
    if (image) image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} alt={label} />;
}

function PhotoRow(props: { item: PhotoItem; index: number; total: number } & Omit<Props, "photos" | "onAddFiles" | "selectMessages">) {
  const { item, index, total } = props;
  const replaceRef = useRef<HTMLInputElement>(null);
  const busy = item.upload?.stage === "uploading" || item.upload?.stage === "processing";
  const failed = item.upload?.stage === "failed" ? item.upload : null;
  const canRetry = !!failed && failed.failure?.next === "retry" && failed.file !== null;
  const label = `사진 ${index + 1}`;
  const status = stageText(item);
  const localFile = busy ? item.upload?.file : null;
  const imageLabel = `${label}/${total}${item.caption ? `: ${item.caption}` : ""}`;

  return (
    <li className={styles.photoRow}>
      <div className={styles.photoHead}>
        <div className={styles.thumb}>
          {localFile ? <LocalThumbnail file={localFile} label={imageLabel} /> : item.assetId && !item.missing ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ownerImageUrl(item.assetId)} alt={imageLabel} width={item.width ?? undefined} height={item.height ?? undefined} />
          ) : (
            <svg className={styles.thumbEmpty} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9h16v11H4zM3 6h18v3H3zM12 6v14M12 6H8.5A2 2 0 1 1 10 2.7L12 6Zm0 0h3.5A2 2 0 1 0 14 2.7L12 6Z" />
            </svg>
          )}
        </div>
        <div className={styles.photoInfo}>
          <p className={styles.photoTitle}>{label}</p>
          {status && (
            <p className={styles.help}>
              {status}
              {item.assetId ? " · 바꾸는 동안 기존 사진이 유지돼요" : ""}
            </p>
          )}
          {busy && item.upload?.stage === "uploading" && (
            <progress className={styles.progress} max={1} value={item.upload.progress} aria-label={`${label} 올리는 중`} />
          )}
          {item.missing && !item.upload && (
            <p className={styles.fieldError}>이 사진을 불러올 수 없어요. 사진을 다시 선택해 주세요.</p>
          )}
          {failed && (
            <p className={styles.fieldError} role="alert">
              {failed.failure?.message ?? "사진을 올리지 못했어요."}
              {item.assetId ? " 기존 사진은 그대로 있어요." : ""}
            </p>
          )}
        </div>
      </div>

      {canRetry && (
        <button type="button" className={styles.smallButton} onClick={() => props.onRetry(item.id)}>
          다시 시도
        </button>
      )}
      <div className={styles.photoActions}>
        <button type="button" className={styles.smallButton} disabled={busy} aria-label={`${label} ${item.missing || (failed && !canRetry) ? "다시 선택" : "바꾸기"}`} onClick={() => replaceRef.current?.click()}>
          {item.missing || (failed && !canRetry) ? "사진 다시 선택" : "바꾸기"}
        </button>
        <button
          type="button"
          className={styles.smallButton}
          disabled={index === 0}
          data-move={`${item.id}:up`}
          aria-label={`${label} 위로 이동`}
          onClick={() => moveAndKeepFocus(props.onMove, index, -1, item.id)}
        >
          위로
        </button>
        <button
          type="button"
          className={styles.smallButton}
          disabled={index === total - 1}
          data-move={`${item.id}:down`}
          aria-label={`${label} 아래로 이동`}
          onClick={() => moveAndKeepFocus(props.onMove, index, 1, item.id)}
        >
          아래로
        </button>
        <button type="button" className={styles.smallDanger} id={`remove-photo-${item.id}`} aria-label={`${label} 빼기`} onClick={() => props.onRemove(item.id)}>
          빼기
        </button>
        <input
          ref={replaceRef}
          type="file"
          accept={PHOTO_ACCEPT}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) props.onReplace(item.id, file);
          }}
        />
      </div>

      <TextField
        id={`photo-caption-${item.id}`}
        label={`${label} 설명`}
        value={item.caption}
        max={LIMITS.caption.max}
        onChange={(v) => props.onCaption(item.id, v)}
      />
    </li>
  );
}

export function PhotoList(props: Props) {
  const addRef = useRef<HTMLInputElement>(null);
  const { photos } = props;
  const slots = LIMITS.photos.max - photos.length;

  return (
    <section className={styles.section} aria-labelledby="photos-title">
      <div className={styles.labelRow}>
        <h2 id="photos-title" className={styles.sectionTitle} tabIndex={-1}>
          추억 사진 <span className={styles.required}>(필수, 1~{LIMITS.photos.max}장)</span>
        </h2>
        <span className={styles.count}>
          {photos.length}/{LIMITS.photos.max}
        </span>
      </div>
      <p className={styles.help}>
        JPG·PNG·WebP 사진을 장당 15MB까지 올릴 수 있어요. 직접 찍었거나 써도 되는 사진만 올려 주세요. 사진 속 위치 정보는
        지우고 저장해요.
      </p>

      {props.selectMessages.length > 0 && (
        <div className={styles.alert} role="alert">
          {props.selectMessages.map((m, i) => (
            <p key={i}>{m}</p>
          ))}
        </div>
      )}

      {photos.length > 0 && (
        <ol className={styles.photoList}>
          {photos.map((item, index) => (
            <PhotoRow key={item.id} item={item} index={index} total={photos.length} {...props} />
          ))}
        </ol>
      )}

      <button
        type="button"
        className={styles.secondaryButton}
        id="add-photos"
        disabled={slots <= 0}
        onClick={() => addRef.current?.click()}
      >
        {slots > 0 ? `사진 추가 (${slots}장 더 넣을 수 있어요)` : "사진은 6장까지 넣을 수 있어요"}
      </button>
      <input
        ref={addRef}
        type="file"
        accept={PHOTO_ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) props.onAddFiles(files);
        }}
      />
    </section>
  );
}
