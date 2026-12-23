"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GiftRenderer } from "@/components/gift-renderer/GiftRenderer";
import { LIMITS } from "@/lib/draft/limits";
import type { GiftDraft } from "@/lib/draft/types";
import type { LoadedDraft } from "@/lib/draft/load";
import { validateForPublish } from "@/lib/draft/validate";
import { isBlank } from "@/lib/draft/text";
import { photoFailure } from "@/lib/upload/messages";
import { precheckPhoto } from "@/lib/upload/precheck";
import { ownerImageUrl, uploadPhoto } from "@/lib/upload/client";
import { loadDraft, publishGift, saveDraft, type SaveExtra } from "./api";
import { AutosaveController, type AutosaveState } from "./autosave";
import {
  draftFromFields,
  fieldsFromDraft,
  movePhoto,
  needsPhotoConsent,
  restorePhoto,
  remainingPhotoSlots,
  renderGiftFromFields,
  sessionBytes,
  textForCopy,
  type EditorFields,
  type PhotoItem,
  type PhotoUpload,
} from "./model";
import { toast, toastStore } from "@/components/toast/store";
import { PhotoList } from "./PhotoList";
import { PublishPanel } from "./PublishPanel";
import { WrapPicker } from "./WrapPicker";
import { TextField } from "./TextField";
import { useMediaQuery } from "./useMediaQuery";
import styles from "./editor.module.css";

type Props = { initial: LoadedDraft; isAnonymous: boolean };

function SaveStatus({ state, uploading, failedPhotos, onRetry }: { state: AutosaveState<SaveExtra>; uploading: number; failedPhotos: number; onRetry: () => void }) {
  // 올리는 중인 사진은 아직 초안에 들어가지 않았으므로 "저장됨"으로 보이지 않게 한다.
  const busyUpload = state.status === "saved" && uploading > 0;
  const text =
    busyUpload
      ? "사진 올리는 중…"
      : state.status === "saved"
      ? (failedPhotos > 0 ? `사진 ${failedPhotos}장을 확인해 주세요` : "저장됨")
      : state.status === "pending" || state.status === "saving"
        ? "저장 중…"
        : state.status === "error"
          ? "저장 실패"
          : state.status === "conflict"
            ? "저장 멈춤"
            : "저장할 수 없음";
  const tone = busyUpload ? styles.statusBusy : state.status === "saved" ? (failedPhotos > 0 ? styles.statusBad : styles.statusOk) : state.status === "error" || state.status === "conflict" || state.status === "gone" ? styles.statusBad : styles.statusBusy;
  return (
    <div className={styles.statusBar}>
      <p className={`${styles.status} ${tone}`} role="status" aria-live="polite" aria-atomic="true">
        {text}
      </p>
      {state.status === "error" && (
        <>
          <p className={styles.statusMessage}>{state.message}</p>
          <button type="button" className={styles.smallButton} id="retry-draft-save" onClick={onRetry}>
            다시 저장
          </button>
        </>
      )}
    </div>
  );
}

export function Editor({ initial, isAnonymous }: Props) {
  const giftId = initial.giftId;
  const [fields, setFields] = useState<EditorFields>(() => fieldsFromDraft(initial.document, initial.assets));
  const [saveState, setSaveState] = useState<AutosaveState<SaveExtra>>({
    status: "saved",
    revision: initial.revision,
    message: null,
    extra: { draftExpiresAt: initial.draftExpiresAt },
  });
  const [view, setView] = useState<"edit" | "preview">("edit");
  // 넓은 화면(PC)은 작성과 미리보기를 좌우로 함께 보여 준다. 휴대폰은 탭으로 바꾼다.
  const wide = useMediaQuery("(min-width: 1024px)");
  const [showFloating, setShowFloating] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);
  const [selectMessages, setSelectMessages] = useState<string[]>([]);
  const [copyText, setCopyText] = useState<string | null>(null);
  const [copyResult, setCopyResult] = useState<string | null>(null);
  const [reloadMessage, setReloadMessage] = useState<string | null>(null);
  const [rendererKey, setRendererKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [confirmedExpiresAt, setConfirmedExpiresAt] = useState<string | null>(null);
  const router = useRouter();
  // 같은 revision의 발행 재시도(응답 유실 등)는 같은 키로 보내 중복 발행을 막는다.
  const publishKey = useRef<{ key: string; revision: number } | null>(null);

  const fieldsRef = useRef(fields);
  useEffect(() => {
    fieldsRef.current = fields;
  }, [fields]);
  const lastDocJson = useRef(JSON.stringify(draftFromFields(fields)));
  const uploadChain = useRef<Promise<void>>(Promise.resolve());
  // 사진마다 마지막으로 시작한 업로드만 반영한다(빼기·되돌리기·바꾸기로 앞선 업로드는 버린다).
  const uploadTokens = useRef(new Map<string, string>());
  const undoToasts = useRef<number[]>([]);
  const conflictRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLElement>(null);
  const previewRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (view === "preview" && !wide) {
      previewRef.current?.querySelector("h2")?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else if (focusRequest) {
      // 채워야 할 칸을 화면 가운데로 옮기고 바로 쓸 수 있게 포커스를 준다.
      const target = document.getElementById(focusRequest.id);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
    }
  }, [view, focusRequest, wide]);

  const focusInput = (id: string) => {
    setShowMissing(true);
    setFocusRequest({ id });
    setView("edit");
  };

  // 휴대폰: 살짝 내려 쓰기 시작하면 아래에 '미리보기'가 떠 있게 한다. 입력 중(키보드)에는 숨긴다.
  useEffect(() => {
    if (wide || view !== "edit") return;
    const update = () => {
      const active = document.activeElement;
      const typing = active instanceof HTMLElement && active.matches("input:not([type=checkbox]):not([type=file]), textarea");
      setShowFloating(window.scrollY > 120 && !typing);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      window.removeEventListener("scroll", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, [wide, view]);

  // 휴대폰 미리보기: 발행 영역이 화면에 들어오기 전까지 그리로 가는 버튼을 띄운다.
  const [publishInView, setPublishInView] = useState(false);
  useEffect(() => {
    const heading = document.getElementById("publish-title");
    if (wide || view !== "preview" || !heading) return;
    // 아래 96px은 떠 있는 버튼 자리라 아직 보이지 않는 것으로 친다.
    const observer = new IntersectionObserver(([entry]) => {
      setPublishInView(entry.isIntersecting || entry.boundingClientRect.top < 0);
    }, { rootMargin: "0px 0px -96px 0px" });
    observer.observe(heading);
    return () => observer.disconnect();
  }, [wide, view]);

  const goToPublish = () => {
    const heading = document.getElementById("publish-title");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  };

  const openPreview = () => {
    if (view === "preview") window.scrollTo(0, 0);
    setFocusRequest(null);
    setRendererKey((key) => key + 1);
    setView("preview");
  };

  // 충돌 안내는 화면 위쪽에 있으므로, 생기면 한 번 보이는 곳으로 옮긴다(입력 포커스는 그대로 둔다).
  useEffect(() => {
    if (saveState.status === "conflict") conflictRef.current?.scrollIntoView({ block: "start" });
  }, [saveState.status]);

  // 오류로 막대가 커지거나 다시 고정될 때, 이미 입력 중인 요소도 가리지 않는다.
  // scroll-margin은 새 스크롤의 여백만 정하므로 현재 포커스는 별도로 확인한다.
  useEffect(() => {
    const page = pageRef.current;
    const top = topRef.current;
    if (!page || !top) return;
    const keepFocusVisible = () => {
      const focused = document.activeElement;
      if (!(focused instanceof HTMLElement) || !page.contains(focused) || top.contains(focused)) return;
      const bar = top.getBoundingClientRect();
      const field = focused.getBoundingClientRect();
      const coveredByBar = bar.top >= 0 && field.top < bar.bottom + 8;
      const belowViewport = field.bottom > window.innerHeight - 8;
      if (field.bottom > 0 && (coveredByBar || belowViewport)) {
        focused.scrollIntoView({ block: "start" });
      }
    };
    // 충돌 시에는 기존의 충돌 안내 스크롤을 우선한다.
    if (saveState.status !== "conflict") keepFocusVisible();
    // 휴대폰에서 위로 스크롤하면 주소창이 나타나며 화면 높이가 바뀐다. 그때 입력 칸으로 끌어내리지 않도록
    // 화면이 크게 줄어들 때(키보드가 올라올 때)만 다시 맞춘다.
    const viewport = window.visualViewport;
    let lastHeight = viewport?.height ?? window.innerHeight;
    const onViewportResize = () => {
      const height = viewport?.height ?? window.innerHeight;
      const keyboardOpened = height < lastHeight - 120;
      lastHeight = height;
      if (keyboardOpened) keepFocusVisible();
    };
    page.addEventListener("focusin", keepFocusVisible);
    (viewport ?? window).addEventListener("resize", onViewportResize);
    return () => {
      page.removeEventListener("focusin", keepFocusVisible);
      (viewport ?? window).removeEventListener("resize", onViewportResize);
    };
  }, [saveState.status]);

  const controller = useMemo(
    () =>
      new AutosaveController<GiftDraft, SaveExtra>({
        revision: initial.revision,
        extra: { draftExpiresAt: initial.draftExpiresAt },
        delayMs: 800,
        send: (doc, revision) => saveDraft(giftId, doc, revision),
        onState: setSaveState,
      }),
    // 선물이 바뀌면 상위에서 key로 새로 만든다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    controller.resume();
    return () => controller.dispose();
  }, [controller]);

  // 초안 문서가 실제로 바뀐 경우에만 자동 저장한다(업로드 진행률 변화는 저장하지 않음).
  useEffect(() => {
    const json = JSON.stringify(draftFromFields(fields));
    if (json === lastDocJson.current) return;
    lastDocJson.current = json;
    controller.update(JSON.parse(json) as GiftDraft);
  }, [fields, controller]);

  // 저장되지 않은 내용이나 올리는 중인 사진이 있으면 페이지를 떠나기 전에 확인한다.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasLocalPhotos = fieldsRef.current.photos.some((p) => p.upload !== null);
      if (controller.hasUnsavedChanges() || hasLocalPhotos) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onOnline = () => controller.retry();
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("online", onOnline);
    };
  }, [controller]);

  const navigating = useRef(false);
  const navigateAfterSave = async (href: string, event: { preventDefault: () => void }) => {
    const hasLocalPhotos = () => fieldsRef.current.photos.some((photo) => photo.upload !== null);
    if (!navigating.current && !controller.hasUnsavedChanges() && !hasLocalPhotos()) return;

    event.preventDefault();
    if (navigating.current) return;
    navigating.current = true;
    const alreadyGone = controller.getState().status === "gone";
    try {
      const saved = await controller.flush();
      // 저장 도중 권한을 잃으면 복사 화면을 먼저 보여 준다.
      if (!alreadyGone && controller.getState().status === "gone") return;
      if (saved && !hasLocalPhotos()) {
        router.push(href);
      } else if (window.confirm("아직 저장되지 않은 내용이나 사진이 있어요. 이 화면을 나갈까요?")) {
        router.push(href);
      }
    } finally {
      navigating.current = false;
    }
  };

  const setField = (key: "recipientName" | "senderName" | "letter" | "giftHint") => (value: string) =>
    setFields((f) => ({ ...f, [key]: value }));

  const patchItem = useCallback((id: string, patch: Partial<PhotoItem>) => {
    setFields((f) => ({ ...f, photos: f.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  }, []);

  const patchUpload = useCallback((id: string, patch: Partial<PhotoUpload>) => {
    setFields((f) => ({
      ...f,
      photos: f.photos.map((p) => (p.id === id && p.upload ? { ...p, upload: { ...p.upload, ...patch } } : p)),
    }));
  }, []);

  // 사진은 한 장씩 차례로 올린다(휴대폰 데이터·메모리 부담을 줄임).
  const startUpload = useCallback(
    (id: string, file: File) => {
      const token = crypto.randomUUID();
      uploadTokens.current.set(id, token);
      const isCurrent = () => uploadTokens.current.get(id) === token;
      patchItem(id, { upload: { stage: "uploading", progress: 0, file, failure: null } });
      uploadChain.current = uploadChain.current.then(async () => {
        if (!isCurrent()) return; // 기다리는 사이 빼거나 바꾼 사진
        const result = await uploadPhoto(giftId, file, {
          otherBytes: sessionBytes(fieldsRef.current.photos, id),
          onStage: (stage) => { if (isCurrent()) patchUpload(id, { stage }); },
          onProgress: (progress) => { if (isCurrent()) patchUpload(id, { progress }); },
        });
        if (!isCurrent()) return;
        if (result.ok) {
          patchItem(id, { assetId: result.assetId, width: result.width, height: result.height, bytes: file.size, upload: null, missing: false });
        } else if ("failure" in result) {
          patchUpload(id, { stage: "failed", failure: result.failure });
        } else if ("apiError" in result) {
          patchUpload(id, { stage: "failed", failure: { code: "server_error", message: result.apiError.message, next: "retry" } });
        } else {
          patchUpload(id, { stage: "failed", failure: photoFailure("upload_failed") });
        }
      });
    },
    [giftId, patchItem, patchUpload],
  );

  const addFiles = (files: File[]) => {
    const messages: string[] = [];
    const current = fieldsRef.current.photos;
    let slots = remainingPhotoSlots(current);
    let bytes = sessionBytes(current);
    const added: Array<{ item: PhotoItem; file: File }> = [];
    for (const file of files) {
      if (slots <= 0) {
        messages.push(`사진은 ${LIMITS.photos.max}장까지 넣을 수 있어요. 나머지 사진은 넣지 않았어요.`);
        break;
      }
      const checked = precheckPhoto(file, bytes);
      if (!checked.ok) {
        messages.push(`${file.name}: ${photoFailure(checked.code).message}`);
        continue;
      }
      slots -= 1;
      bytes += file.size;
      added.push({
        file,
        item: { id: crypto.randomUUID(), assetId: null, width: null, height: null, caption: "", bytes: file.size, upload: null, missing: false },
      });
    }
    setSelectMessages(messages);
    if (added.length) {
      // 상태 갱신은 호출 순서대로 적용되므로, 항목을 넣은 뒤 업로드 상태를 붙인다.
      setFields((f) => ({ ...f, photos: [...f.photos, ...added.map((a) => a.item)] }));
      added.forEach((a) => startUpload(a.item.id, a.file));
    }
  };

  const replacePhoto = (id: string, file: File) => {
    const checked = precheckPhoto(file, sessionBytes(fieldsRef.current.photos, id));
    if (!checked.ok) {
      setSelectMessages([`${file.name}: ${photoFailure(checked.code).message}`]);
      return;
    }
    setSelectMessages([]);
    patchItem(id, { bytes: file.size });
    startUpload(id, file);
  };

  const retryPhoto = (id: string) => {
    const file = fieldsRef.current.photos.find((p) => p.id === id)?.upload?.file;
    if (file) startUpload(id, file);
  };

  const removePhoto = (id: string) => {
    const index = fieldsRef.current.photos.findIndex((p) => p.id === id);
    const item = fieldsRef.current.photos[index];
    if (!item) return;
    uploadTokens.current.delete(id);
    setFields((f) => ({ ...f, photos: f.photos.filter((p) => p.id !== id) }));
    const toastId = toast("사진을 뺐어요.", "ok", { label: "되돌리기", onClick: () => undoRemove(item, index) });
    if (toastId !== null) undoToasts.current.push(toastId);
  };

  const undoRemove = (item: PhotoItem, index: number) => {
    if (!restorePhoto(fieldsRef.current.photos, item, index)) {
      toast("사진 수나 용량이 가득 차서 되돌리지 못했어요.", "bad");
      return;
    }
    setFields((f) => ({ ...f, photos: restorePhoto(f.photos, item, index) ?? f.photos }));
    // 올리던 중에 뺐다면 처음부터 다시 올린다.
    if (item.upload?.file && item.upload.stage !== "failed") startUpload(item.id, item.upload.file);
    requestAnimationFrame(() => document.getElementById(`remove-photo-${item.id}`)?.focus());
  };

  // 작성 화면을 나가거나 서버 버전을 불러오면 되돌릴 대상이 없으므로 알림을 닫는다.
  const clearUndo = () => {
    undoToasts.current.forEach((id) => toastStore.dismiss(id));
    undoToasts.current = [];
  };
  useEffect(() => clearUndo, []);

  const loadServerVersion = async () => {
    setReloadMessage(null);
    const result = await loadDraft(giftId);
    if (!result.ok) {
      setReloadMessage(result.message);
      return;
    }
    const next = fieldsFromDraft(result.draft.document, result.draft.assets);
    lastDocJson.current = JSON.stringify(draftFromFields(next));
    clearUndo();
    uploadTokens.current.clear();
    controller.reset(result.draft.revision);
    setFields(next);
    setCopyText(null);
    setCopyResult(null);
    setRendererKey((k) => k + 1);
  };

  const copyMine = async () => {
    const text = textForCopy(fieldsRef.current);
    setCopyText(text);
    try {
      await navigator.clipboard.writeText(text);
      setCopyResult("내 글을 복사했어요.");
    } catch {
      setCopyResult("자동 복사가 되지 않았어요. 아래 글을 길게 눌러 직접 복사해 주세요.");
    }
  };

  const previewGift = useMemo(() => renderGiftFromFields(fields, ownerImageUrl), [fields]);
  const draft = useMemo(() => draftFromFields(fields), [fields]);
  const publishIssues = useMemo(() => validateForPublish(draft), [draft]);
  const pendingPhotos = fields.photos.filter((p) => p.upload || p.missing).length;

  const issueTarget = (path: string) => {
    if (path === "photos") return fields.photos.length < LIMITS.photos.max ? "add-photos" : "photos-title";
    if (path.startsWith("photos.")) {
      const photo = draft.photos[Number(path.split(".")[1])];
      if (!photo) return "photos-title";
      return path.endsWith(".caption") ? `photo-caption-${photo.id}` : `remove-photo-${photo.id}`;
    }
    return `draft-${path}`;
  };
  const missingPaths = {
    recipientName: isBlank(draft.recipientName),
    senderName: isBlank(draft.senderName),
    photos: fields.photos.length === 0,
    letter: isBlank(draft.letter),
  };
  const missingIssues = publishIssues.filter(({ path }) => missingPaths[path as keyof typeof missingPaths]);
  // 비어 있는 필수 칸 안내(발행·미리보기를 누른 뒤부터 보인다). 채우면 바로 사라진다.
  const missingError = (path: keyof typeof missingPaths) =>
    showMissing && missingPaths[path] ? missingIssues.find((issue) => issue.path === path)?.message ?? null : null;
  const previewForPublish = () => {
    if (missingIssues.length) {
      setShowMissing(true);
      setFocusRequest({ id: issueTarget(missingIssues[0].path) });
      return;
    }
    setShowMissing(false);
    openPreview();
  };
  const publishBlockers = [
    ...publishIssues.map(({ path, message }) => ({ message, target: issueTarget(path) })),
    ...(pendingPhotos > 0 ? [{ message: `처리 중이거나 다시 선택해야 하는 사진이 ${pendingPhotos}장 있어요. 처리가 끝난 사진만 미리보기에 보여요.`, target: "photos-title" }] : []),
    ...(saveState.status === "conflict" ? [{ message: "다른 곳에서 먼저 저장한 내용이 있어요. 서버 버전을 불러와 주세요.", target: "load-server-version" }] : []),
    ...(saveState.status === "error" ? [{ message: "저장하지 못한 내용이 있어요. ‘다시 저장’을 눌러 저장한 뒤 발행해 주세요.", target: "retry-draft-save" }] : []),
  ];

  // 상태 갱신은 다음 렌더에 반영되므로, 연속 클릭은 ref로 막는다.
  const publishingRef = useRef(false);
  /** 공유 화면으로 넘어가면 true, 발행하지 못했으면 false */
  const publish = async (): Promise<boolean> => {
    if (publishingRef.current) return true;
    publishingRef.current = true;
    setPublishing(true);
    setPublishError(null);
    // 자동 저장 대기 중인 내용을 먼저 저장하고, 저장된 revision으로 발행한다.
    const saved = await controller.flush();
    if (!saved) {
      setPublishError("저장하지 못한 내용이 있어 발행하지 않았어요. 저장 상태를 확인한 뒤 다시 발행해 주세요.");
      publishingRef.current = false;
      setPublishing(false);
      return false;
    }
    const revision = controller.getState().revision;
    if (!publishKey.current || publishKey.current.revision !== revision) {
      publishKey.current = { key: crypto.randomUUID(), revision };
    }
    const result = await publishGift(giftId, revision, publishKey.current.key);
    if (result.ok) {
      setConfirmedExpiresAt(result.expiresAt);
      // 공유 화면으로 이동하는 동안 버튼은 계속 막아 둔다.
      router.push(`/share/${giftId}?published=${initial.firstPublishedAt ? "updated" : "1"}`);
      return true;
    }
    const detail = result.issues?.length ? ` (${result.issues.map((i) => i.message).join(" ")})` : "";
    setPublishError(`${result.message}${detail}`);
    publishingRef.current = false;
    setPublishing(false);
    return false;
  };

  const needsConsent = needsPhotoConsent(fields.photos.flatMap((p) => (p.assetId ? [p.assetId] : [])), initial.publishedAssetIds);
  const upToDate = initial.publishedRevision === saveState.revision && saveState.status === "saved";
  // 이미 발행한 것을 고쳤고 더 확인할 것이 없으면, 발행 영역을 거치지 않고 바로 반영한다.
  // 만료일은 첫 발행 때 정해져 바뀌지 않는다. 새 사진(동의)이나 막힌 항목이 있으면 발행 영역으로 보낸다.
  const canRepublishNow = initial.firstPublishedAt !== null && !needsConsent && !upToDate && publishBlockers.length === 0;
  const publishShortcut = {
    label: publishing ? "발행하는 중…" : canRepublishNow ? "수정 내용 반영하기" : "발행 전 확인",
    onClick: async () => {
      if (!canRepublishNow) goToPublish();
      else if (!(await publish())) goToPublish();
    },
  };

  if (saveState.status === "gone") {
    const recoveryText = textForCopy(fields);
    return (
      <div className={styles.page} role="main">
        <div className={styles.alert} role="alert">
          <p>{saveState.message}</p>
        </div>
        <div className={styles.section}>
          <p>아직 저장되지 않은 글을 복사한 뒤 화면을 나갈 수 있어요.</p>
          <button type="button" className={styles.smallButton} onClick={copyMine}>내 글 복사하기</button>
          <p role="status">{copyResult}</p>
          <textarea className={styles.input} readOnly rows={6} value={recoveryText} aria-label="복사할 내 글" onFocus={(e) => e.currentTarget.select()} />
          <Link href="/my" onNavigate={(event) => navigateAfterSave("/my", event)}>내 선물로 가기</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={wide ? `${styles.page} ${styles.pageWide}` : styles.page} role="main" ref={pageRef}>
      <header className={styles.top} ref={topRef}>
        <Link href="/my" className={styles.back} onNavigate={(event) => navigateAfterSave("/my", event)}>
          ← 내 선물
        </Link>
        <SaveStatus
          state={saveState}
          uploading={fields.photos.filter((p) => p.upload && p.upload.stage !== "failed").length}
          failedPhotos={fields.photos.filter((photo) => photo.upload?.stage === "failed" || photo.missing).length}
          onRetry={() => controller.retry()}
        />
        {wide && (
          <button type="button" className={`${styles.smallButton} ${styles.publishShortcut}`} disabled={publishing} onClick={publishShortcut.onClick}>
            {publishShortcut.label}
          </button>
        )}
      </header>

      {saveState.status === "conflict" && (
        <div className={styles.alert} role="alert" ref={conflictRef}>
          <p>
            <strong>다른 탭이나 기기에서 먼저 저장한 내용이 있어요.</strong> 덮어쓰지 않도록 자동 저장을 멈췄어요.
          </p>
          <div className={styles.row}>
            <button type="button" className={styles.smallButton} onClick={copyMine}>
              내 글 복사하기
            </button>
            <button type="button" className={styles.smallButton} id="load-server-version" onClick={loadServerVersion}>
              서버 버전 불러오기
            </button>
          </div>
          <p className={styles.help}>서버 버전을 불러오면 이 화면에서 고친 내용은 사라져요. 먼저 내 글을 복사해 두세요.</p>
          {copyResult && <p>{copyResult}</p>}
          {copyText !== null && (
            <textarea className={styles.input} readOnly rows={6} value={copyText} aria-label="복사할 내 글" onFocus={(e) => e.currentTarget.select()} />
          )}
          {reloadMessage && <p className={styles.fieldError}>{reloadMessage}</p>}
        </div>
      )}

      {!wide && <div className={styles.tabs} role="group" aria-label="화면 전환">
        <button type="button" className={view === "edit" ? styles.tabActive : styles.tab} aria-pressed={view === "edit"} onClick={() => setView("edit")}>
          작성
        </button>
        <button
          type="button"
          className={view === "preview" ? styles.tabActive : styles.tab}
          aria-pressed={view === "preview"}
          onClick={openPreview}
        >
          미리보기
        </button>
      </div>}

      <div className={wide ? styles.split : undefined}>
      {(wide || view === "edit") && (
        <form className={styles.form} onSubmit={(e) => e.preventDefault()} noValidate>
          <h1 className={styles.title}>크리스마스 선물 만들기</h1>
          {initial.firstPublishedAt && (
            <div className={styles.editSummary}>
              <p>수정 내용을 반영하면 받은 사람도 볼 수 있어요. <Link href={`/share/${giftId}`} onNavigate={(event) => navigateAfterSave(`/share/${giftId}`, event)}>보낸 링크 보기</Link></p>
            </div>
          )}
          {/* 비어 있는 칸은 각 칸 아래에 안내한다. 화면 읽기 프로그램에는 한 번에 알린다. */}
          <p className={styles.srOnly} role="alert">{showMissing && missingIssues.length > 0 ? `필수 항목 ${missingIssues.length}개를 채워 주세요.` : ""}</p>

          <section className={styles.section} aria-labelledby="names-title">
            <h2 id="names-title" className={styles.sectionTitle}>
              누구에게 보내나요?
            </h2>
            <TextField id="draft-recipientName" label="받는 사람 별명" value={fields.recipientName} onChange={setField("recipientName")} max={LIMITS.name.max} required placeholder="예: 눈사람" error={missingError("recipientName")} />
            <TextField id="draft-senderName" label="보내는 사람 별명" value={fields.senderName} onChange={setField("senderName")} max={LIMITS.name.max} required placeholder="예: 루돌프" error={missingError("senderName")} />
          </section>

          <PhotoList
            photos={fields.photos}
            selectMessages={selectMessages}
            missingError={missingError("photos")}
            onAddFiles={addFiles}
            onReplace={replacePhoto}
            onRetry={retryPhoto}
            onRemove={removePhoto}
            onMove={(i, d) => setFields((f) => ({ ...f, photos: movePhoto(f.photos, i, d) }))}
            onCaption={(id, caption) => patchItem(id, { caption })}
          />

          <div className={styles.section}>
            <TextField id="draft-letter" label="전하고 싶은 마음" value={fields.letter} onChange={setField("letter")}
              max={LIMITS.letter.max} required multiline rows={10} sectionLabel error={missingError("letter")} />
          </div>

          <div className={styles.section}>
            <TextField
              id="draft-giftHint"
              label="하나 더 전하는 말"
              value={fields.giftHint}
              onChange={setField("giftHint")}
              max={LIMITS.giftHint.max}
              multiline
              rows={3}
              sectionLabel
              placeholder="예: 25일에 케이크 들고 갈게"
              help="선물 마지막 장면에 보여요. 주소나 비밀번호는 적지 마세요."
            />
          </div>

          {!wide && (
            // 맨 아래 대신 화면 아래에 떠 있는 버튼. 살짝 내려 쓰기 시작하면 나타난다.
            <div data-floating={showFloating} className={showFloating ? `${styles.floatingAction} ${styles.floatingVisible}` : styles.floatingAction}>
              <button type="button" className={styles.primaryButton} onClick={previewForPublish}>
                선물 미리보기
              </button>
            </div>
          )}
        </form>
      )}
      {(wide || view === "preview") && (
        <section ref={previewRef} className={wide ? styles.previewArea : `${styles.previewArea} ${styles.previewDocked}`} aria-label="받는 화면 미리보기">
          <WrapPicker value={fields.wrap} onChange={(wrap) => setFields((f) => ({ ...f, wrap }))} />
          <div className={styles.previewGift}>
            <GiftRenderer key={rendererKey} gift={previewGift} mode="preview" embedded={wide}
              // 휴대폰은 받는 화면처럼 넘긴다. 발행 영역을 보는 동안은 화면이 밀리지 않게 멈춘다. PC는 작성 중이라 넘기지 않는다.
              playback={wide ? "still" : publishInView ? "paused" : "auto"} />
          </div>
          <PublishPanel
            giftId={giftId}
            isAnonymous={isAnonymous}
            expiresAt={initial.firstPublishedAt ? initial.expiresAt : null}
            confirmedExpiresAt={confirmedExpiresAt}
            blockers={publishBlockers}
            onResolve={focusInput}
            upToDate={upToDate}
            publishing={publishing}
            error={publishError}
            onPublish={publish}
            onNavigateShare={(event) => navigateAfterSave(`/share/${giftId}`, event)}
            needsConsent={needsConsent}
          />
          {!wide && (
            <button type="button" className={styles.secondaryButton} onClick={() => setView("edit")}>
              작성으로 돌아가기
            </button>
          )}
          {!wide && (
            <div data-floating={!publishInView} className={publishInView ? styles.floatingAction : `${styles.floatingAction} ${styles.floatingVisible}`}>
              <button type="button" className={styles.primaryButton} disabled={publishing} onClick={publishShortcut.onClick}>
                {publishShortcut.label}
              </button>
            </div>
          )}
        </section>
      )}
      </div>
    </div>
  );
}
