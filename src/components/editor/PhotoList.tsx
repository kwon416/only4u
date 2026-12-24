"use client";

import { useEffect, useRef, useState } from "react";
import { ownerThumbnailUrl } from "@/lib/upload/client";
import { PHOTO_ACCEPT } from "@/lib/upload/precheck";
import { LIMITS } from "@/lib/draft/limits";
import type { PhotoItem } from "./model";
import { AddPhotoIcon } from "@/components/post/icons";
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
  /** 사진이 한 장도 없을 때 발행·미리보기를 누르면 보이는 안내 */
  missingError?: string | null;
};

// 순서를 바꾸면 행이 옮겨져 포커스가 사라지므로, 옮긴 사진의 손잡이로 포커스를 돌려준다.
function focusHandle(id: string) {
  requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-handle="${id}"]`)?.focus());
}

/** 사진을 빼면 누른 버튼이 사라지므로, 같은 자리에 온 사진(없으면 앞 사진)의 빼기 버튼으로 포커스를 옮긴다. */
function focusAfterRemove(nextId: string | undefined) {
  requestAnimationFrame(() => document.getElementById(nextId ? `remove-photo-${nextId}` : "add-photos")?.focus());
}

/** from에서 to로 한 칸씩 옮긴다(Editor의 한 칸 이동을 그대로 쓴다). */
function reorder(onMove: Props["onMove"], from: number, to: number) {
  const step = to > from ? 1 : -1;
  for (let i = from; i !== to; i += step) onMove(i, step);
}

/** 자리마다의 왼쪽 위와 가운데(문서 좌표). 선반은 여러 줄이라 가로·세로를 함께 본다. */
type Slot = { x: number; y: number; cx: number; cy: number };
type Drag = { id: string; from: number; to: number; dx: number; dy: number; startX: number; startY: number; slots: Slot[] };

function stageText(item: PhotoItem): string | null {
  const u = item.upload;
  if (!u) return null;
  if (u.stage === "uploading") return `불러오는 중 ${Math.round(u.progress * 100)}%`;
  if (u.stage === "processing") return "불러오는 중";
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

type RowProps = { item: PhotoItem; index: number; total: number; style?: React.CSSProperties; dragging: boolean;
  onHandleDown: (e: React.PointerEvent<HTMLButtonElement>, id: string, index: number) => void;
  onHandleKey: (e: React.KeyboardEvent<HTMLButtonElement>, id: string, index: number) => void;
} & Omit<Props, "photos" | "onAddFiles" | "selectMessages" | "missingError">;

function PhotoRow(props: RowProps) {
  const { item, index, total } = props;
  const replaceRef = useRef<HTMLInputElement>(null);
  const busy = item.upload?.stage === "uploading" || item.upload?.stage === "processing";
  const failed = item.upload?.stage === "failed" ? item.upload : null;
  const canRetry = !!failed && failed.failure?.next === "retry" && failed.file !== null;
  const label = `사진 ${index + 1}`;
  const status = stageText(item);
  const localFile = busy ? item.upload?.file : null;
  const imageLabel = `${label}/${total}${item.caption ? `: ${item.caption}` : ""}`;

  const pickAgain = item.missing || (failed && !canRetry);

  return (
    <li className={props.dragging ? `${styles.photoRow} ${styles.photoRowDragging}` : styles.photoRow} style={props.style} data-photo-row={item.id}>
      <div className={styles.photoCard}>
        {/* 사진 칸을 누르면 이 자리의 사진을 다른 사진으로 바꾼다. */}
        <button
          type="button"
          className={pickAgain ? `${styles.thumb} ${styles.thumbAttention}` : busy ? `${styles.thumb} ${styles.thumbLoading}` : styles.thumb}
          disabled={busy}
          aria-label={`${label} ${pickAgain ? "다시 고르기" : "다른 사진으로 바꾸기"}`}
          onClick={() => replaceRef.current?.click()}
        >
          {localFile ? <LocalThumbnail file={localFile} label={imageLabel} /> : item.assetId && !item.missing ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ownerThumbnailUrl(item.assetId)} alt={imageLabel} width={item.width ?? undefined} height={item.height ?? undefined} draggable={false} />
          ) : null}
        </button>
        <div className={styles.photoCaption}>
          {item.assetId ? <TextField
            id={`photo-caption-${item.id}`}
            label={`${label} 설명`}
            value={item.caption}
            max={LIMITS.caption.max}
            onChange={(v) => props.onCaption(item.id, v)}
            placeholder="설명 (선택)"
            compact
          /> : <p className={styles.help}>사진이 준비되면 설명을 쓸 수 있어요.</p>}
        </div>
        <button type="button" className={styles.removeX} id={`remove-photo-${item.id}`} aria-label={`${label} 빼기`} title="빼기" onClick={() => props.onRemove(item.id)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <button
          type="button"
          className={styles.dragHandle}
          data-handle={item.id}
          disabled={total < 2}
          aria-label={`${label} 순서 바꾸기. 끌어서 옮기거나 화살표 키로 옮겨요`}
          onPointerDown={(e) => props.onHandleDown(e, item.id, index)}
          onKeyDown={(e) => props.onHandleKey(e, item.id, index)}
        >
          <svg aria-hidden="true" viewBox="0 0 16 12" width="16" height="12" fill="currentColor">
            <rect x="0" y="0" width="16" height="2" rx="1" /><rect x="0" y="5" width="16" height="2" rx="1" /><rect x="0" y="10" width="16" height="2" rx="1" />
          </svg>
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

      {/* 올리는 중·정리하는 중은 글 대신 사진 칸의 반짝이는 자리 표시로 보여 준다(화면 읽기 프로그램에는 글로). */}
      {status && <p className={styles.srOnly}>{`${label} ${status}`}</p>}
      {((item.missing && !item.upload) || failed) && (
        <div className={styles.photoStatus}>
          {item.missing && !item.upload && (
            <p className={styles.fieldError}>이 사진을 불러올 수 없어요. 사진 칸을 눌러 다시 골라 주세요.</p>
          )}
          {failed && (
            <p className={styles.fieldError} role="alert">
              {failed.failure?.message ?? "사진을 올리지 못했어요."}
              {item.assetId ? " 기존 사진은 그대로 있어요." : ""}
              {!canRetry ? " 사진 칸을 눌러 다시 골라 주세요." : ""}
            </p>
          )}
          {canRetry && (
            <button type="button" className={styles.smallButton} onClick={() => props.onRetry(item.id)}>
              다시 시도
            </button>
          )}

        </div>
      )}
    </li>
  );
}

export function PhotoList(props: Props) {
  const addRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const { photos, onMove } = props;
  const slots = LIMITS.photos.max - photos.length;
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [announce, setAnnounce] = useState("");

  const update = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  // 끌기는 손잡이에서만 시작한다(그래서 사진 줄 다른 곳을 눌러 스크롤하는 것은 그대로 된다).
  const onHandleDown = (e: React.PointerEvent<HTMLButtonElement>, id: string, from: number) => {
    if (e.button !== 0 || photos.length < 2 || !listRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rows = Array.from(listRef.current.querySelectorAll<HTMLElement>("[data-photo-row]"));
    const slots = rows.map((row): Slot => {
      const r = row.getBoundingClientRect();
      const y = r.top + window.scrollY;
      return { x: r.left, y, cx: r.left + r.width / 2, cy: y + r.height / 2 };
    });
    update({ id, from, to: from, dx: 0, dy: 0, startX: e.clientX, startY: e.clientY + window.scrollY, slots });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    // 화면 끝에 가까우면 조금씩 스크롤해서 긴 목록도 옮길 수 있게 한다.
    if (e.clientY < 72) window.scrollBy(0, -12);
    else if (e.clientY > window.innerHeight - 72) window.scrollBy(0, 12);
    const dx = e.clientX - d.startX;
    const dy = e.clientY + window.scrollY - d.startY;
    // 끄는 사진의 가운데와 가장 가까운 자리로 간다.
    const own = d.slots[d.from];
    const distance = (slot: Slot) => Math.hypot(own.cx + dx - slot.cx, own.cy + dy - slot.cy);
    const to = d.slots.reduce((best, slot, i) => (distance(slot) < distance(d.slots[best]) ? i : best), d.from);
    update({ ...d, dx, dy, to });
  };

  const finish = (commit: boolean) => {
    const d = dragRef.current;
    if (!d) return;
    update(null);
    if (commit && d.to !== d.from) {
      reorder(onMove, d.from, d.to);
      setAnnounce(`사진 ${d.from + 1}을 ${d.to + 1}번째로 옮겼어요.`);
      focusHandle(d.id);
    }
  };

  const onHandleKey = (e: React.KeyboardEvent<HTMLButtonElement>, id: string, index: number) => {
    const delta = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    const to = index + delta;
    if (to < 0 || to >= photos.length) return;
    onMove(index, delta);
    setAnnounce(`사진 ${index + 1}을 ${to + 1}번째로 옮겼어요.`);
    focusHandle(id);
  };

  // 끄는 동안 다른 사진은 비켜 선다(실제 순서는 놓을 때 바꾼다).
  const rowStyle = (index: number): React.CSSProperties | undefined => {
    if (!drag) return undefined;
    if (index === drag.from) return { transform: `translate(${drag.dx}px, ${drag.dy}px)` };
    const shift = drag.from < index && index <= drag.to ? -1 : drag.to <= index && index < drag.from ? 1 : 0;
    if (!shift) return undefined;
    const slot = drag.slots[index];
    const next = drag.slots[index + shift];
    return { transform: `translate(${next.x - slot.x}px, ${next.y - slot.y}px)` };
  };

  return (
    <section className={styles.shelfSection} aria-labelledby="photos-title">
      <div className={styles.labelRow}>
        <h2 id="photos-title" className={styles.sectionTitle} tabIndex={-1}>
          추억 한 장<span className={styles.srOnly}> (필수, 1~{LIMITS.photos.max}장)</span>
        </h2>
        <span className={styles.count}>사진 {photos.length} / {LIMITS.photos.max}</span>
      </div>
      <p className={styles.help}>편지에 함께 넣을 사진을 골라 주세요.</p>
      {props.missingError && <p id="photos-required-error" className={styles.fieldError}>{props.missingError}</p>}

      <p className={styles.srOnly} aria-live="polite">{announce}</p>

      {props.selectMessages.length > 0 && (
        <div className={styles.alert} role="alert">
          {props.selectMessages.map((m, i) => (
            <p key={i}>{m}</p>
          ))}
        </div>
      )}

      <div className={styles.shelf}>
      {photos.length > 0 && (
        <ol
          ref={listRef}
          className={drag ? `${styles.photoList} ${styles.photoListDragging}` : styles.photoList}
          onPointerMove={onPointerMove}
          onPointerUp={() => finish(true)}
          onPointerCancel={() => finish(false)}
          onLostPointerCapture={() => finish(true)}
        >
          {photos.map((item, index) => (
            <PhotoRow
              key={item.id}
              item={item}
              index={index}
              total={photos.length}
              style={rowStyle(index)}
              dragging={drag?.id === item.id}
              onHandleDown={onHandleDown}
              onHandleKey={onHandleKey}
              {...props}
              onRemove={(id) => {
                props.onRemove(id);
                focusAfterRemove((photos[index + 1] ?? photos[index - 1])?.id);
              }}
            />
          ))}
        </ol>
      )}

      <button
        type="button"
        className={styles.addPhoto}
        id="add-photos"
        disabled={slots <= 0}
        aria-describedby={props.missingError ? "photos-required-error" : undefined}
        data-invalid={!!props.missingError || undefined}
        onClick={() => addRef.current?.click()}
      >
        <AddPhotoIcon />
        {slots > 0 ? "사진 추가" : `${LIMITS.photos.max}장을 다 넣었어요`}
      </button>
      </div>
      <input
        ref={addRef}
        type="file"
        accept={PHOTO_ACCEPT}
        aria-invalid={!!props.missingError || undefined}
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
