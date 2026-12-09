"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { GiftRendererProps, LazyGiftRendererProps, RenderPhoto } from "./types";
import { beginOpening, finishOpening, openError, type OpeningState } from "./gift-opening";
import { getPhotoAlt, getScenes, type Scene } from "./scenes";
import styles from "./GiftRenderer.module.css";

function Photo({ photo, index, total }: { photo: RenderPhoto; index: number; total: number }) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retryRef = useRef<HTMLButtonElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const focusImageAfterRetry = useRef(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!failed && focusImageAfterRetry.current) {
      imageRef.current?.focus();
      focusImageAfterRetry.current = false;
    }
  }, [failed]);

  return (
    <figure className={styles.photo}>
      <div
        className={failed ? `${styles.photoFrame} ${styles.failedFrame}` : styles.photoFrame}
        style={{ "--photo-ratio": photo.width / photo.height } as React.CSSProperties}
      >
        {/* 쿠키 기반 서버 프록시 주소를 그대로 요청한다. Next 이미지 캐시를 거치지 않는다. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imageRef}
          key={attempt}
          src={photo.src}
          width={photo.width}
          height={photo.height}
          alt={getPhotoAlt(photo, index, total)}
          hidden={failed}
          referrerPolicy="no-referrer"
          onError={() => { setFailed(true); setRetrying(false); }}
          tabIndex={-1}
          onLoad={() => {
            focusImageAfterRetry.current = document.activeElement === retryRef.current;
            setFailed(false);
            setRetrying(false);
          }}
        />
        {failed && (
          <div className={styles.photoError}>
            <p>사진을 불러오지 못했어요. 글은 계속 볼 수 있어요.</p>
            <button
              ref={retryRef}
              type="button"
              className={styles.secondaryButton}
              aria-disabled={retrying}
              onClick={() => {
                if (retrying) return;
                // 실패 안내와 버튼을 유지해 재시도 도중 키보드 포커스가 사라지지 않는다.
                setRetrying(true);
                setAttempt((value) => value + 1);
              }}
            >{retrying ? "다시 불러오는 중…" : "다시 시도"}</button>
            <p className={styles.smallText}>아래의 다음 버튼으로 계속 읽을 수 있어요.</p>
          </div>
        )}
      </div>
      {photo.caption && <figcaption className={styles.caption}>{photo.caption}</figcaption>}
    </figure>
  );
}

function Hint({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  const hintId = useId();
  const contentRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (revealed) contentRef.current?.focus();
  }, [revealed]);

  return (
    <div className={styles.hint}>
      {!revealed && <>
        <div className={styles.parcel} aria-hidden="true"><span /></div>
        <p>마지막으로 남겨 둔 작은 힌트가 있어요.</p>
        <button type="button" className={styles.primaryButton} aria-expanded={false} aria-controls={hintId}
          onClick={() => setRevealed(true)}>선물 힌트 보기</button>
      </>}
      <p id={hintId} ref={contentRef} tabIndex={-1} hidden={!revealed} className={styles.hintText}>
        {revealed ? text : ""}
      </p>
    </div>
  );
}

const coverOnly: Scene[] = [{ kind: "cover", key: "cover" }];

/** 같은 선물의 편집 미리보기와 수신 화면에서 사용한다. 다른 선물로 바꿀 때는 상위에서 key를 바꾼다. */
export function GiftRenderer(props: GiftRendererProps | LazyGiftRendererProps) {
  const { mode, reportHref } = props;
  const [opening, setOpening] = useState<OpeningState>({ status: "idle" });
  const openingRef = useRef<OpeningState>(opening);
  const mounted = useRef(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const openAlert = useRef<HTMLParagraphElement>(null);
  const gift = "cover" in props ? (opening.status === "opened" ? opening.gift : undefined) : props.gift;
  const cover = "cover" in props ? props.cover : props.gift;
  const scenes = gift ? getScenes(gift) : coverOnly;
  const [sceneKey, setSceneKey] = useState("cover");
  const currentIndex = Math.max(0, scenes.findIndex((scene) => scene.key === sceneKey));
  const scene = scenes[currentIndex];
  // 편집 중 선택한 사진/힌트가 사라지면 표지로 확정한다. 같은 항목을 복원해도 자동 개봉하지 않는다.
  if (sceneKey !== scene.key) setSceneKey(scene.key);
  const [hasNavigated, setHasNavigated] = useState(false);
  const announcement = gift && hasNavigated ? `전체 ${scenes.length}장면 중 ${currentIndex + 1}번째 장면` : "";
  const titleRef = useRef<HTMLHeadingElement>(null);
  const photoPaperRef = useRef<HTMLDivElement>(null);
  const lightsRef = useRef<HTMLDivElement>(null);
  const focusRequested = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useLayoutEffect(() => {
    const paper = photoPaperRef.current;
    if (!paper) return;
    const frame = paper.querySelector<HTMLElement>(`.${styles.photoFrame}`);
    if (!frame) return;

    const fitPhoto = () => {
      const chromeHeight = paper.getBoundingClientRect().height - frame.getBoundingClientRect().height;
      const scrollMargin = parseFloat(getComputedStyle(paper).scrollMarginBlockStart) || 0;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const remaining = viewportHeight - Math.max(16, scrollMargin) - Math.ceil(chromeHeight) - 8;
      paper.style.setProperty("--photo-space", `${Math.max(0, remaining)}px`);
    };
    const observer = new ResizeObserver(fitPhoto);
    observer.observe(paper);
    window.addEventListener("resize", fitPhoto);
    window.visualViewport?.addEventListener("resize", fitPhoto);
    fitPhoto();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fitPhoto);
      window.visualViewport?.removeEventListener("resize", fitPhoto);
      paper.style.removeProperty("--photo-space");
    };
  }, [scene.key]);

  useEffect(() => {
    // 외부 편집에 따른 장면 변경은 편집기의 입력 포커스를 빼앗지 않는다.
    if (focusRequested.current) {
      if (scene.kind === "photo") {
        titleRef.current?.focus({ preventScroll: true });
        photoPaperRef.current?.scrollIntoView({ block: "start" });
      } else {
        titleRef.current?.focus();
      }
      focusRequested.current = false;
    }
  }, [scene.key, scene.kind]);

  useEffect(() => {
    if (opening.status !== "failed" || document.activeElement !== document.body) return;
    // 비활성화된 버튼에서 포커스가 빠졌다면 되돌린다. 다른 곳으로 이동한 포커스는 그대로 둔다.
    if (opening.retryable) openButton.current?.focus();
    else openAlert.current?.focus();
  }, [opening]);

  function goTo(nextScene: Scene | undefined) {
    if (!nextScene || nextScene.key === scene.key) return;
    focusRequested.current = true;
    setSceneKey(nextScene.key);
    // 제목은 포커스로 읽으므로 라이브 영역에는 진행 번호만 한 번 알린다.
    setHasNavigated(true);
  }

  async function openGift() {
    if (gift || !("cover" in props)) {
      animateOpening();
      goTo(scenes[1]);
      return;
    }
    const loading = beginOpening(openingRef.current);
    if (!loading) return;
    // 렌더가 반영되기 전의 연타도 요청을 다시 시작하지 못하게 한다.
    openingRef.current = loading;
    setOpening(loading);
    animateOpening();

    let result: OpeningState;
    try {
      result = finishOpening(await props.loadGift());
    } catch {
      result = openError();
    }
    if (!mounted.current) return;
    openingRef.current = result;
    setOpening(result);
    if (result.status === "opened") goTo(getScenes(result.gift)[1]);
  }

  function animateOpening() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lightsRef.current?.animate(
      [{ transform: "scale(.94)", opacity: 1 }, { transform: "scale(1)", opacity: .15 }],
      { duration: 300, easing: "ease-out" },
    );
  }

  const recipientName = cover.recipientName || (mode === "preview" ? "받는 사람" : "");
  const senderName = cover.senderName || (mode === "preview" ? "보내는 사람" : "");
  const recipient = <span className={mode === "preview" && !cover.recipientName ? styles.placeholder : undefined}>{recipientName}</span>;
  const sender = <span className={mode === "preview" && !cover.senderName ? styles.placeholder : undefined}>{senderName}</span>;
  const title = scene.kind === "cover" ? <>{recipient}에게 온 크리스마스 선물</>
    : scene.kind === "photo" ? `사진 ${scene.index + 1}/${gift?.photos.length}`
      : scene.kind === "letter" ? <>{sender}의 편지</> : "선물 힌트";
  const isLast = scene.kind !== "cover" && currentIndex === scenes.length - 1;
  const isOpening = opening.status === "loading";
  const failure = opening.status === "failed" ? opening : null;

  return (
    <section className={styles.renderer} aria-labelledby={titleId}>
      {mode === "preview" && <p className={styles.preview}>미리보기: 아직 보내지 않았어요</p>}
      <div ref={scene.kind === "photo" ? photoPaperRef : undefined} className={scene.kind === "photo" ? `${styles.paper} ${styles.photoPaper}` : styles.paper}>
        <div ref={lightsRef} className={styles.lights} aria-hidden="true" />
        <header className={styles.header}>
          <span className={styles.brand}>only4u</span>
          {scene.kind !== "cover" && <span className={styles.progress} aria-hidden="true">{currentIndex + 1} / {scenes.length} 장면</span>}
        </header>
        <div className={scene.kind === "cover" ? styles.cover : styles.scene}>
          {scene.kind === "cover" && <div className={styles.coverOrnament} aria-hidden="true"><span /></div>}
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>{title}</h2>
          {scene.kind === "cover" && <>
            <p className={styles.sender}>보내는 사람: {sender}</p>
            {failure && <p className={styles.openError} ref={openAlert} tabIndex={-1} role="alert">{failure.message}</p>}
            {(!failure || failure.retryable) && (
              <button ref={openButton} type="button" className={styles.primaryButton}
                onClick={openGift} disabled={isOpening} aria-busy={isOpening}>
                {isOpening ? "여는 중…" : failure ? "다시 시도" : "선물 열기"}
              </button>
            )}
          </>}
          {gift && scene.kind === "photo" && <Photo key={`${scene.photo.id}:${scene.photo.src}`} photo={scene.photo} index={scene.index} total={gift.photos.length} />}
          {gift && scene.kind === "letter" && (
            <div className={styles.letter}>
              <p className={styles.salutation}>{recipient}에게</p>
              <p className={styles.letterBody}>{gift.letter}</p>
              <p className={styles.signature}>from. {sender}</p>
            </div>
          )}
          {gift && scene.kind === "hint" && <Hint text={gift.giftHint} />}
          {isLast && <p className={styles.farewell}>메리 크리스마스, {recipient}</p>}
        </div>
        {scene.kind !== "cover" && <nav className={styles.navigation} aria-label="선물 장면 이동">
          <button type="button" className={styles.secondaryButton} onClick={() => goTo(scenes[currentIndex - 1])}>이전</button>
          <button type="button" className={styles.primaryButton} onClick={() => goTo(isLast ? scenes.find((entry) => entry.kind === "photo") ?? scenes[0] : scenes[currentIndex + 1])}>
            {isLast ? "처음부터 다시 보기" : "다음"}
          </button>
        </nav>}
        <p className={styles.srOnly} aria-live="polite" aria-atomic="true">{announcement}</p>
      </div>
      {mode === "recipient" && reportHref && <footer className={styles.footer}>
        <a href={reportHref} referrerPolicy="no-referrer">신고·노출 중지 요청</a>
      </footer>}
    </section>
  );
}

export default GiftRenderer;
