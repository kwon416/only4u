"use client";

import { useState } from "react";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import { onePhotoGift } from "./fixtures";
import styles from "./page.module.css";

export function PreviewExample() {
  const [showPhoto, setShowPhoto] = useState(true);
  const [hint, setHint] = useState(onePhotoGift.giftHint);
  return <>
    <GiftRenderer gift={{ ...onePhotoGift, photos: showPhoto ? onePhotoGift.photos : [], giftHint: hint }} mode="preview" reportHref="#report-example" />
    <fieldset className={styles.controls}>
      <legend>작성 중 변경 확인</legend>
      <label><input type="checkbox" checked={showPhoto} onChange={(event) => setShowPhoto(event.target.checked)} /> 합성 사진 포함</label>
      <label htmlFor="preview-hint">합성 힌트 수정 — 비우면 힌트 장면이 사라져요</label>
      <textarea id="preview-hint" value={hint} onChange={(event) => setHint(event.target.value)} />
    </fieldset>
  </>;
}
