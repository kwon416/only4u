"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { GiftRendererProps, LazyGiftRendererProps, RenderPhoto } from "./types";
import { beginOpening, finishOpening, openError, type OpeningState } from "./gift-opening";
import { getPhotoAlt, getScenes, type Scene } from "./scenes";
import { canAutoAdvance } from "./story";
import { StoryProgress, StoryTapZone, usePageHidden, useReducedMotion } from "./StoryPhotos";
import Link from "next/link";
import { motion } from "motion/react";
import { SnowToggle } from "@/components/winter/SnowToggle";
import { WrapBackdrop, WrapGround } from "./wraps/WrapScene";
import { Ending } from "./endings/Ending";
import { wrapOrDefault } from "../../lib/draft/wrap";
import styles from "./GiftRenderer.module.css";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 표지의 선물 상자. 열기를 누르면 뚜껑이 들리고 리본이 풀린다(동작 줄이기에서는 생략). */
function GiftBox({ lidRef }: { lidRef: React.Ref<SVGGElement> }) {
  return (
    <div className={styles.giftBox} aria-hidden="true">
      <svg viewBox="0 0 96 96" focusable="false">
        <ellipse className={styles.boxShadow} cx="48" cy="90" rx="34" ry="4" />
        <rect className={styles.boxBody} x="16" y="44" width="64" height="44" rx="4" />
        <rect className={styles.ribbon} x="43" y="44" width="10" height="44" />
        <g ref={lidRef} className={styles.lid}>
          <rect className={styles.boxLid} x="10" y="32" width="76" height="14" rx="4" />
          <rect className={styles.ribbon} x="43" y="32" width="10" height="14" />
          <path className={styles.bow} d="M48 32 C38 16 22 20 30 30 C33 33 42 32 48 32 Z M48 32 C58 16 74 20 66 30 C63 33 54 32 48 32 Z" />
          <circle className={styles.ribbon} cx="48" cy="31" r="4" />
        </g>
      </svg>
    </div>
  );
}

function Photo({ photo, index, total, onReady, onSkip, onAction, onHoldChange }: {
  photo: RenderPhoto;
  index: number;
  total: number;
  onReady: (ready: boolean) => void;
  onSkip: () => void;
  onAction: (action: "prev" | "next") => void;
  onHoldChange: (holding: boolean) => void;
}) {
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
      <StoryTapZone onAction={onAction} onHoldChange={onHoldChange}>
        <div className={failed ? `${styles.photoFrame} ${styles.failedFrame}` : styles.photoFrame}>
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
            onError={() => { setFailed(true); setRetrying(false); onReady(false); }}
            tabIndex={-1}
            onLoad={() => {
              focusImageAfterRetry.current = document.activeElement === retryRef.current;
              setFailed(false);
              setRetrying(false);
              onReady(true);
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
              <button type="button" className={styles.secondaryButton} onClick={onSkip}>편지 읽기</button>
            </div>
          )}
        </div>
      </StoryTapZone>
      {photo.caption && <figcaption className={styles.caption}>{photo.caption}</figcaption>}
    </figure>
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
  const autoAdvanceControl = useRef<HTMLButtonElement>(null);
  const gift = "cover" in props ? (opening.status === "opened" ? opening.gift : undefined) : props.gift;
  const cover = "cover" in props ? props.cover : props.gift;
  // 응답에 포장이 빠져도(예: 배포 전후가 섞인 경우) 기본 포장으로 그린다.
  const wrap = wrapOrDefault(gift?.wrap ?? cover.wrap);
  const scenes = gift ? getScenes(gift) : coverOnly;
  const [sceneKey, setSceneKey] = useState("cover");
  const currentIndex = Math.max(0, scenes.findIndex((scene) => scene.key === sceneKey));
  const scene = scenes[currentIndex];
  // 편집 중 선택한 사진/힌트가 사라지면 표지로 확정한다. 같은 항목을 복원해도 자동 개봉하지 않는다.
  if (sceneKey !== scene.key) setSceneKey(scene.key);
  const [hasNavigated, setHasNavigated] = useState(false);
  // 표지를 뺀 차례(사진·편지·힌트)만 센다. 화면의 점 표시와 같은 기준이다.
  const announcement = gift && hasNavigated && currentIndex > 0 ? `${scenes.length - 1}개 중 ${currentIndex}번째` : "";
  const titleRef = useRef<HTMLHeadingElement>(null);
  const photoPaperRef = useRef<HTMLDivElement>(null);
  const lightsRef = useRef<HTMLDivElement>(null);
  const lidRef = useRef<SVGGElement>(null);
  const focusRequested = useRef(false);
  const titleId = useId();
  // 사진 스토리: 자동 넘김 상태. 넘김 여부는 story.ts의 canAutoAdvance가 정한다.
  const reducedMotionSetting = useReducedMotion();
  const pageHidden = usePageHidden();
  const [readyPhotoKey, setReadyPhotoKey] = useState<string | null>(null);
  const [holding, setHolding] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [direction, setDirection] = useState<1 | -1>(1);
  const storyPlaying = canAutoAdvance({
    mode, sceneKind: scene.kind, reducedMotion: reducedMotionSetting, hidden: pageHidden,
    holding, autoAdvance, photoReady: readyPhotoKey === scene.key,
  });

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useLayoutEffect(() => {
    const paper = photoPaperRef.current;
    if (!paper) return;
    const frame = paper.querySelector<HTMLElement>(`.${styles.photoFrame}`);
    if (!frame) return;

    // 받는 화면은 아래 신고 링크와 바깥 여백까지 한 화면에 들어가게 맞춰 스크롤바가 생기지 않게 한다.
    const outer = mode === "recipient" && paper.parentElement ? paper.parentElement : paper;
    const fitPhoto = () => {
      // 설명은 사진 틀 아래에서 읽는다. 길이가 달라도 같은 화면의 사진 틀은 유지한다.
      const captionHeight = paper.querySelector(`.${styles.caption}`)?.getBoundingClientRect().height ?? 0;
      const chromeHeight = outer.getBoundingClientRect().height - frame.getBoundingClientRect().height - captionHeight;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      let reserved: number;
      if (outer !== paper && outer.parentElement) {
        const page = getComputedStyle(outer.parentElement);
        reserved = (parseFloat(page.paddingTop) || 0) + (parseFloat(page.paddingBottom) || 0) + 1;
      } else {
        const scrollMargin = parseFloat(getComputedStyle(paper).scrollMarginBlockStart) || 0;
        reserved = Math.max(16, scrollMargin) + 8;
      }
      const remaining = viewportHeight - reserved - Math.ceil(chromeHeight);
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
  }, [scene.key, mode]);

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

  /** auto: 자동 넘김·터치(포커스를 옮기지 않는다). 키보드·스크린리더 버튼은 제목으로 포커스를 옮긴다. */
  function goTo(nextScene: Scene | undefined, how: { auto?: boolean } = {}) {
    if (!nextScene || nextScene.key === scene.key) return;
    const active = document.activeElement;
    focusRequested.current = !how.auto || (nextScene.kind === "letter"
      && (active === titleRef.current || active === autoAdvanceControl.current));
    setDirection(scenes.indexOf(nextScene) < currentIndex ? -1 : 1);
    setSceneKey(nextScene.key);
    // 제목은 포커스로 읽으므로 라이브 영역에는 진행 번호만 한 번 알린다.
    setHasNavigated(true);
  }

  async function openGift() {
    if (gift || !("cover" in props)) {
      await animateOpening();
      if (mounted.current) goTo(scenes[1]);
      return;
    }
    const loading = beginOpening(openingRef.current);
    if (!loading) return;
    // 렌더가 반영되기 전의 연타도 요청을 다시 시작하지 못하게 한다.
    openingRef.current = loading;
    setOpening(loading);
    const opened = animateOpening();

    let result: OpeningState;
    try {
      result = finishOpening(await props.loadGift());
    } catch {
      result = openError();
    }
    await opened;
    // 열지 못해 표지에 남으면 뚜껑을 다시 닫는다.
    if (result.status !== "opened") lidRef.current?.getAnimations().forEach((animation) => animation.cancel());
    if (!mounted.current) return;
    openingRef.current = result;
    setOpening(result);
    if (result.status === "opened") goTo(getScenes(result.gift)[1]);
  }

  /** 뚜껑이 열리는 동안(최대 약 0.4초) 기다린다. 동작 줄이기에서는 바로 끝난다. */
  async function animateOpening(): Promise<void> {
    if (reducedMotion()) return;
    lightsRef.current?.animate(
      [{ transform: "scale(.94)", opacity: 1 }, { transform: "scale(1)", opacity: .15 }],
      { duration: 300, easing: "ease-out" },
    );
    const lid = lidRef.current?.animate(
      [{ transform: "none", opacity: 1 }, { transform: "translateY(-18px) rotate(-14deg)", opacity: 0 }],
      { duration: 380, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" },
    );
    if (!lid) return;
    // 숨은 탭 등에서 애니메이션이 멈춰도 개봉이 막히지 않게 0.6초까지만 기다린다.
    await Promise.race([lid.finished.catch(() => undefined), new Promise((resolve) => window.setTimeout(resolve, 600))]);
  }

  const recipientName = cover.recipientName || (mode === "preview" ? "받는 사람" : "");
  const senderName = cover.senderName || (mode === "preview" ? "보내는 사람" : "");
  const recipient = <span className={mode === "preview" && !cover.recipientName ? styles.placeholder : undefined}>{recipientName}</span>;
  const sender = <span className={mode === "preview" && !cover.senderName ? styles.placeholder : undefined}>{senderName}</span>;
  const title = scene.kind === "cover" ? <><span className={styles.dedication}>{recipient}에게</span>크리스마스 선물이 도착했어요</>
    : scene.kind === "photo" ? `사진 ${scene.index + 1} / ${gift?.photos.length}`
      : scene.kind === "letter" ? <>{sender}의 편지</> : <>메리 크리스마스, {recipient}</>;
  const isLast = scene.kind !== "cover" && currentIndex === scenes.length - 1;
  const isOpening = opening.status === "loading";
  const prevScene = scenes[currentIndex - 1];
  const nextScene = isLast ? scenes.find((entry) => entry.kind === "photo") ?? scenes[0] : scenes[currentIndex + 1];
  const photoCount = gift?.photos.length ?? 0;
  const replayLabel = photoCount > 0 ? "사진부터 다시 보기" : "처음부터 다시 보기";
  const letterScene = scenes.find((entry) => entry.kind === "letter");
  const coverCanOpen = scene.kind === "cover" && (opening.status !== "failed" || opening.retryable);
  const canToggleAuto = mode === "recipient" && !reducedMotionSetting && (scene.kind === "photo" || coverCanOpen);

  function onStoryKey(event: React.KeyboardEvent | KeyboardEvent) {
    if (scene.kind !== "photo" || event.altKey || event.ctrlKey || event.metaKey) return;
    if ((event.target as Element | null)?.closest?.("input, textarea, select, button, a")) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); goTo(prevScene); }
    else if (event.key === "ArrowRight") { event.preventDefault(); goTo(nextScene); }
    else if (event.key === " " && canToggleAuto) {
      event.preventDefault();
      if (!event.repeat) setAutoAdvance((playing) => !playing);
    }
  }
  // 받는 화면은 사진을 터치한 뒤(포커스가 페이지 밖)에도 ←/→가 먹도록 문서 전체에서 받는다.
  const storyKeyRef = useRef(onStoryKey);
  useEffect(() => { storyKeyRef.current = onStoryKey; });
  useEffect(() => {
    if (mode !== "recipient") return;
    const listener = (event: KeyboardEvent) => storyKeyRef.current(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [mode]);
  const failure = opening.status === "failed" ? opening : null;

  return (
    <section className={styles.renderer} data-wrap={wrap} aria-labelledby={titleId} onKeyDown={mode === "preview" ? onStoryKey : undefined}>
      <div ref={scene.kind === "photo" ? photoPaperRef : undefined} className={scene.kind === "photo" ? `${styles.paper} ${styles.photoPaper}` : scene.kind === "cover" ? `${styles.paper} ${styles.nightPaper}` : scene.kind === "letter" ? `${styles.paper} ${styles.letterPaper}` : styles.paper}>
        {scene.kind === "cover" && <WrapBackdrop wrap={wrap} variant="cover" />}
        <div ref={lightsRef} className={styles.lights} aria-hidden="true" />
        <header className={scene.kind === "cover" ? styles.header : `${styles.header} ${styles.nightHeader}`}>
          {/* 연 뒤에도 표지의 밤하늘을 위쪽 띠로 이어 같은 선물 안에 있다는 느낌을 준다 */}
          {scene.kind !== "cover" && <WrapBackdrop wrap={wrap} variant="band" />}
          {/* 받는 화면의 로고는 소개 화면으로 가는 링크다. 편집 미리보기에서는 작성 중인 화면을 떠나지 않게 글자만 둔다. */}
          {mode === "recipient"
            ? <Link className={styles.brand} href="/" prefetch={false}>only4u</Link>
            : <span className={styles.brand}>only4u</span>}
          {canToggleAuto && (
            <button ref={autoAdvanceControl} type="button" className={styles.autoAdvance} aria-pressed={autoAdvance}
              onClick={() => setAutoAdvance((playing) => !playing)}>
              사진 자동 넘김 <span aria-hidden="true">· {autoAdvance ? "켬" : "끔"}</span>
            </button>
          )}
          {scene.kind === "photo" && (
            <StoryProgress total={photoCount} current={scene.index} playing={storyPlaying}
              onComplete={() => goTo(scenes[currentIndex + 1], { auto: true })} />
          )}
          {scene.kind !== "cover" && scene.kind !== "photo" && (
            <span className={styles.progress} aria-hidden="true">
              {scenes.slice(1).map((entry, i) => <i key={entry.key} className={i + 1 === currentIndex ? styles.current : i + 1 < currentIndex ? styles.seen : undefined} />)}
            </span>
          )}
        </header>
        <motion.div key={scene.key} className={scene.kind === "cover" ? styles.cover : styles.scene}
          initial={scene.kind === "photo" && !reducedMotionSetting ? { opacity: 0, x: 28 * direction } : false}
          animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, ease: "easeOut" }}>
          {scene.kind === "cover" && <GiftBox lidRef={lidRef} />}
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>{title}</h2>
          {scene.kind === "cover" && <>
            <p className={styles.sender}>보내는 사람: {sender}</p>
            <WrapGround wrap={wrap} className={styles.coverLand} />
            <div className={styles.coverActions}>
              {failure && <p className={styles.openError} ref={openAlert} tabIndex={-1} role="alert">{failure.message}</p>}
              <div className={styles.coverButtons}>
                <span />
                {(!failure || failure.retryable) ? (
                  <button ref={openButton} type="button" className={styles.primaryButton}
                    onClick={openGift} disabled={isOpening} aria-busy={isOpening}>
                    {isOpening ? "여는 중…" : failure ? "다시 시도" : "선물 열기"}
                  </button>
                ) : <span />}
                <SnowToggle />
              </div>
            </div>
          </>}
          {gift && scene.kind === "photo" && (
            <Photo key={`${scene.photo.id}:${scene.photo.src}`} photo={scene.photo} index={scene.index} total={gift.photos.length}
              onReady={(ready) => setReadyPhotoKey(ready ? scene.key : null)}
              onSkip={() => goTo(letterScene)}
              onHoldChange={setHolding}
              onAction={(action) => goTo(action === "next" ? nextScene : prevScene?.kind === "photo" ? prevScene : undefined, { auto: true })} />
          )}
          {gift && scene.kind === "letter" && (
            // 편지는 읽는 중이라 탭으로는 넘기지 않는다. 오른쪽으로 밀면 마지막 사진으로 돌아간다.
            <StoryTapZone tap={false} onHoldChange={() => {}}
              onAction={(action) => goTo(action === "prev" ? prevScene : nextScene, { auto: true })}>
              <div className={styles.letter}>
                {/* 받는 사람·보내는 사람은 표지와 제목에 이미 있다. 편지에는 직접 쓴 글만 둔다. */}
                <p className={styles.letterBody}>{gift.letter}</p>
              </div>
            </StoryTapZone>
          )}
          {gift && scene.kind === "ending" && <Ending wrap={wrap} sender={sender} message={gift.giftHint} reducedMotion={reducedMotionSetting} />}
        </motion.div>
        {/* 사진은 터치·스와이프(키보드는 ←/→)로만 넘긴다. 스크린리더·키보드 사용자를 위해 화면에 보이지 않는 이전·다음 버튼을 둔다(포커스를 받으면 보인다). */}
        {scene.kind === "photo" && <nav className={styles.storyKeys} aria-label="사진 넘기기">
          <button type="button" className={styles.secondaryButton} onClick={() => goTo(prevScene)}>이전</button>
          <button type="button" className={styles.secondaryButton} onClick={() => goTo(nextScene)}>다음</button>
        </nav>}
        {(scene.kind === "letter" || scene.kind === "ending") && <nav className={styles.navigation} aria-label="선물 장면 이동">
          <button type="button" className={styles.primaryButton} onClick={() => goTo(nextScene)}>
            {isLast ? replayLabel : "선물 마저 열기"}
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
