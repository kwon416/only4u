"use client";

import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { GiftRendererProps, LazyGiftRendererProps, RenderPhoto } from "./types";
import { beginOpening, finishOpening, openError, type OpeningState } from "./gift-opening";
import { getPhotoAlt, getScenes, type Scene } from "./scenes";
import { canAutoAdvance } from "./story";
import { StoryProgress, StoryTapZone, usePageHidden, useReducedMotion } from "./StoryPhotos";
import Link from "next/link";
import { motion } from "motion/react";
import { Envelope } from "@/components/post/Envelope";
import { ArrowLeft, ArrowRight, StarMark } from "@/components/post/icons";
import { PostHeader, PostLabel } from "@/components/post/PostHeader";
import { Snowfall } from "@/components/winter/Snowfall";
import { graphemeLength } from "../../lib/draft/text";
import { subjectParticle } from "../../lib/text/particle";
import { Ending } from "./endings/Ending";
import { wrapOrDefault } from "../../lib/draft/wrap";
import styles from "./GiftRenderer.module.css";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 카드 디자인별로 내리는 것의 양(눈·금빛 가루·불티). 색은 CSS가 정한다. */
const FALL = { "snow-night": 0.5, "red-ribbon": 0.3, fireplace: 0.35 } as const;

/** 설명이 차지할 줄 수. 폴라로이드 사진 크기를 정할 때 미리 비워 둔다. */
const captionLines = (caption: string) => {
  const length = graphemeLength(caption);
  return length === 0 ? 0 : length <= 12 ? 1 : Math.ceil(length / 24) + 1;
};

function Photo({ photo, index, total, enter, onReady, onSkip }: {
  photo: RenderPhoto;
  index: number;
  total: number;
  onReady: (ready: boolean) => void;
  onSkip: () => void;
  /** 들어오는 움직임의 시작 위치. false면 바로 보인다. */
  enter: { x: number; y: number } | false;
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
    <motion.figure
      className={failed ? `${styles.polaroid} ${styles.failed}` : styles.polaroid}
      style={{ "--ratio": photo.width / photo.height, "--cap-lines": captionLines(photo.caption) } as React.CSSProperties}
      initial={enter ? { opacity: 0, ...enter } : false}
      animate={{ opacity: 1, x: 0, y: 0 }} transition={{ duration: enter && enter.y ? 0.6 : 0.25, ease: "easeOut" }}
    >
      <div className={styles.print}>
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
              className={styles.quietButton}
              aria-disabled={retrying}
              onClick={() => {
                if (retrying) return;
                // 실패 안내와 버튼을 유지해 재시도 도중 키보드 포커스가 사라지지 않는다.
                setRetrying(true);
                setAttempt((value) => value + 1);
              }}
            >{retrying ? "다시 불러오는 중…" : "다시 시도"}</button>
            <button type="button" className={styles.quietButton} onClick={onSkip}>편지 읽기</button>
          </div>
        )}
      </div>
      {photo.caption && <figcaption className={captionLines(photo.caption) > 1 ? `${styles.caption} ${styles.captionLong}` : styles.caption}>{photo.caption}</figcaption>}
    </motion.figure>
  );
}

/** 펼쳐진 편지 위에 놓이는 첫 사진. 사진 장면에서 이미 읽은 사진이라 장식으로 둔다. */
function LetterPhoto({ photo }: { photo: RenderPhoto }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div className={`${styles.polaroid} ${styles.letterPhoto}`} aria-hidden="true"
      style={{ "--ratio": photo.width / photo.height } as React.CSSProperties}>
      <div className={styles.print}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.src} width={photo.width} height={photo.height} alt="" referrerPolicy="no-referrer" draggable={false} onError={() => setFailed(true)} />
      </div>
      {photo.caption && <p className={styles.caption}>{photo.caption}</p>}
    </div>
  );
}

const coverOnly: Scene[] = [{ kind: "cover", key: "cover" }];

/** 같은 선물의 편집 미리보기와 수신 화면에서 사용한다. 다른 선물로 바꿀 때는 상위에서 key를 바꾼다. */
export function GiftRenderer(props: GiftRendererProps | LazyGiftRendererProps) {
  const { mode, reportHref } = props;
  const playback = "playback" in props ? props.playback ?? "auto" : "auto";
  const [opening, setOpening] = useState<OpeningState>({ status: "idle" });
  const openingRef = useRef<OpeningState>(opening);
  const mounted = useRef(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const openAlert = useRef<HTMLParagraphElement>(null);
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
  const flapRef = useRef<SVGGElement>(null);
  const waxRef = useRef<SVGGElement>(null);
  const focusRequested = useRef(false);
  const titleId = useId();
  // 사진 스토리: 자동 넘김 상태. 넘김 여부는 story.ts의 canAutoAdvance가 정한다.
  const reducedMotionSetting = useReducedMotion();
  const pageHidden = usePageHidden();
  const [readyPhotoKey, setReadyPhotoKey] = useState<string | null>(null);
  const [holding, setHolding] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const storyPlaying = canAutoAdvance({
    playback, sceneKind: scene.kind, reducedMotion: reducedMotionSetting, hidden: pageHidden,
    holding, photoReady: readyPhotoKey === scene.key,
  });

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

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
      && active === titleRef.current);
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
    // 열지 못해 표지에 남으면 봉투를 다시 봉한다.
    if (result.status !== "opened") [flapRef, waxRef].forEach((ref) => ref.current?.getAnimations().forEach((animation) => animation.cancel()));
    if (!mounted.current) return;
    openingRef.current = result;
    setOpening(result);
    if (result.status === "opened") goTo(getScenes(result.gift)[1]);
  }

  /** 봉인이 떨어지고 덮개가 접히는 동안(최대 약 0.4초) 기다린다. 동작 줄이기에서는 바로 끝난다. */
  async function animateOpening(): Promise<void> {
    if (reducedMotion()) return;
    waxRef.current?.animate(
      [{ transform: "none", opacity: 1 }, { transform: "translateY(10px) scale(.92)", opacity: 0 }],
      { duration: 200, easing: "ease-in", fill: "forwards" },
    );
    const flap = flapRef.current?.animate(
      [{ transform: "none" }, { transform: "scaleY(0)" }],
      { duration: 260, delay: 140, easing: "ease-in", fill: "forwards" },
    );
    if (!flap) return;
    // 숨은 탭 등에서 애니메이션이 멈춰도 개봉이 막히지 않게 0.6초까지만 기다린다.
    await Promise.race([flap.finished.catch(() => undefined), new Promise((resolve) => window.setTimeout(resolve, 600))]);
  }

  const recipientName = cover.recipientName || (mode === "preview" ? "받는 사람" : "");
  const senderName = cover.senderName || (mode === "preview" ? "보내는 사람" : "");
  const recipient = <span className={mode === "preview" && !cover.recipientName ? styles.placeholder : undefined}>{recipientName}</span>;
  const sender = <span className={mode === "preview" && !cover.senderName ? styles.placeholder : undefined}>{senderName}</span>;
  const photoCount = gift?.photos.length ?? 0;
  const arrival = <><span className={styles.dedication}>{recipient}에게 온</span> <span className={styles.dedication}>크리스마스 편지</span></>;
  const title = scene.kind === "cover" ? arrival
    : scene.kind === "photo" ? <><span className={styles.srOnly}>사진 {scene.index + 1} / {photoCount}. </span>{arrival}</>
      : scene.kind === "letter" ? "편지를 펼치는 순간" : <>메리 크리스마스, {recipient}</>;
  const particle = subjectParticle(senderName);
  const isLast = scene.kind !== "cover" && currentIndex === scenes.length - 1;
  const isOpening = opening.status === "loading";
  const prevScene = scenes[currentIndex - 1];
  // 마지막 장면의 `다시 열어보기`는 봉인된 봉투로 돌아간다.
  const nextScene = isLast ? scenes[0] : scenes[currentIndex + 1];
  const letterScene = scenes.find((entry) => entry.kind === "letter");

  function onStoryKey(event: React.KeyboardEvent | KeyboardEvent) {
    if (scene.kind !== "photo" || event.altKey || event.ctrlKey || event.metaKey) return;
    if ((event.target as Element | null)?.closest?.("input, textarea, select, button, a")) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); goTo(prevScene); }
    else if (event.key === "ArrowRight") { event.preventDefault(); goTo(nextScene); }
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

  const lastPhoto = scene.kind === "photo" && scene.index === photoCount - 1;
  const photoGuide = playback === "still" || reducedMotionSetting ? "사진을 누르면 넘어가요."
    : lastPhoto ? "잠시 후 편지가 펼쳐져요." : "잠시 후 다음 사진이 나와요.";
  const heading = (
    <div className={styles.heading}>
      {scene.kind !== "ending" && <PostLabel className={styles.dateLabel}>12월 24일 · 크리스마스이브</PostLabel>}
      <h2 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>{title}</h2>
      {scene.kind !== "ending" && (
        <p className={styles.sender}>{sender}{particle} 보낸 {scene.kind === "letter" ? (photoCount > 0 ? "사진과 손편지" : "손편지") : "편지 한 통이 도착했어요."}</p>
      )}
    </div>
  );
  const paperClass = { cover: styles.coverPaper, photo: styles.photoPaper, letter: styles.letterPaper, ending: styles.endingPaper }[scene.kind];

  return (
    <section className={styles.renderer} data-wrap={wrap} aria-labelledby={titleId} onKeyDown={mode === "preview" ? onStoryKey : undefined}>
      <div ref={scene.kind === "photo" ? photoPaperRef : undefined} className={`${styles.paper} ${paperClass}`}>
        {scene.kind === "cover" && <Snowfall density={FALL[wrap]} />}
        <PostHeader
          left={mode === "recipient" && scene.kind === "cover" ? <Link className={styles.homeLink} href="/" prefetch={false}><ArrowLeft />홈</Link> : undefined}
          // 받는 화면의 로고는 소개 화면으로 가는 링크다. 편집 미리보기에서는 작성 중인 화면을 떠나지 않게 글자만 둔다.
          logo={mode === "recipient" ? <Link className={styles.brand} href="/" prefetch={false}>only4u</Link> : undefined}
          right="받은 편지"
          rule={scene.kind === "photo" ? (
            <StoryProgress total={photoCount} current={scene.index} playing={storyPlaying} still={playback === "still"}
              onComplete={() => goTo(scenes[currentIndex + 1], { auto: true })} />
          ) : undefined}
        />
        {/* 사진끼리 넘길 때는 봉투를 그대로 두고 사진만 바꾼다. */}
        <Fragment key={scene.kind}>
          {heading}
          {scene.kind === "cover" && <>
            {/* 봉투를 눌러도 열린다. 키보드·화면 읽기 프로그램은 아래 버튼을 쓴다. */}
            <div className={styles.sealed} onClick={!failure || failure.retryable ? () => { if (!isOpening) openGift(); } : undefined}>
              <Envelope open={false} ribbon={wrap === "red-ribbon"} className={styles.envelope} sealedFlap={flapRef} wax={waxRef} />
            </div>
            <div className={styles.actions}>
              {failure && <p className={styles.openError} ref={openAlert} tabIndex={-1} role="alert">{failure.message}</p>}
              {(!failure || failure.retryable) && (
                <button ref={openButton} type="button" className={styles.primaryButton}
                  onClick={openGift} disabled={isOpening} aria-busy={isOpening}>
                  <StarMark />{isOpening ? "여는 중…" : failure ? "다시 시도" : "봉투 열기"}
                </button>
              )}
              {!failure && <p className={styles.guide}>봉인을 열면 사진과 편지가 차례로 나타나요.</p>}
            </div>
          </>}
          {gift && scene.kind === "photo" && <>
            <div className={styles.stage}>
              <Envelope open ribbon={wrap === "red-ribbon"} className={styles.envelope} />
              <StoryTapZone className={styles.stageZone} onHoldChange={setHolding}
                onAction={(action) => goTo(action === "next" ? nextScene : prevScene?.kind === "photo" ? prevScene : undefined, { auto: true })}>
                <Photo key={`${scene.photo.id}:${scene.photo.src}`} photo={scene.photo} index={scene.index} total={photoCount}
                  enter={reducedMotionSetting ? false : scene.index === 0 && direction === 1 ? { x: 0, y: 90 } : { x: 28 * direction, y: 0 }}
                  onReady={(ready) => setReadyPhotoKey(ready ? scene.key : null)}
                  onSkip={() => goTo(letterScene)} />
              </StoryTapZone>
            </div>
            <div className={styles.photoFoot}>
              <PostLabel>{photoCount === 1 ? "먼저 도착한 추억 한 장" : `먼저 도착한 추억 ${scene.index + 1} / ${photoCount}`}</PostLabel>
              <p>{photoGuide}</p>
            </div>
          </>}
          {gift && scene.kind === "letter" && (
            // 편지는 읽는 중이라 탭으로는 넘기지 않는다. 오른쪽으로 밀면 마지막 사진으로 돌아간다.
            <StoryTapZone tap={false} className={styles.unfolded} onHoldChange={() => {}}
              onAction={(action) => goTo(action === "prev" ? prevScene : nextScene, { auto: true })}>
              {gift.photos[0] && <LetterPhoto key={gift.photos[0].src} photo={gift.photos[0]} />}
              <div className={styles.letter}>
                <p className={styles.letterMark} aria-hidden="true"><span>크리스마스 편지</span><span className={styles.letterDate}>12. 24.</span></p>
                <p className={styles.letterTo}>{recipient}에게</p>
                <p className={styles.letterBody}>{gift.letter}</p>
                <p className={styles.letterFrom}>메리 크리스마스, {sender}</p>
              </div>
            </StoryTapZone>
          )}
          {gift && scene.kind === "ending" && <Ending wrap={wrap} sender={sender} message={gift.giftHint} reducedMotion={reducedMotionSetting} />}
        </Fragment>
        {/* 사진은 터치·스와이프(키보드는 ←/→)로만 넘긴다. 스크린리더·키보드 사용자를 위해 화면에 보이지 않는 이전·다음 버튼을 둔다(포커스를 받으면 보인다). */}
        {scene.kind === "photo" && <nav className={styles.storyKeys} aria-label="사진 넘기기">
          <button type="button" className={styles.quietButton} onClick={() => goTo(prevScene)}>이전</button>
          <button type="button" className={styles.quietButton} onClick={() => goTo(nextScene)}>다음</button>
        </nav>}
        {scene.kind === "letter" && <nav className={styles.actions} aria-label="카드 장면 이동">
          <button type="button" className={styles.primaryButton} onClick={() => goTo(nextScene)}>카드 마저 보기</button>
        </nav>}
        {scene.kind === "ending" && <nav className={styles.links} aria-label="카드 장면 이동">
          <button type="button" className={styles.textLink} onClick={() => goTo(nextScene)}><span>다시 열어보기</span><ArrowRight /></button>
          {mode === "recipient" && <Link className={`${styles.textLink} ${styles.goldLink}`} href="/" prefetch={false}><span>홈으로 돌아가기</span><ArrowLeft /></Link>}
        </nav>}
        <p className={styles.srOnly} aria-live="polite" aria-atomic="true">{announcement}</p>
        {mode === "recipient" && reportHref && <footer className={styles.footer}>
          <a href={reportHref} referrerPolicy="no-referrer">신고·노출 중지 요청</a>
        </footer>}
      </div>
    </section>
  );
}

export default GiftRenderer;
