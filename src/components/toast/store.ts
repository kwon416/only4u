// 화면 아래에 잠깐 떴다 사라지는 알림(토스트) 목록. 화면 코드(Toaster)는 이 목록을 그리기만 한다.

export type Toast = { id: number; message: string; tone: "ok" | "bad" };

const SHOW_MS = 3200;
const MAX = 3;

export function createToastStore(setTimer: (fn: () => void, ms: number) => unknown) {
  let toasts: Toast[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());

  const dismiss = (id: number) => {
    const before = toasts.length;
    toasts = toasts.filter((t) => t.id !== id);
    if (toasts.length !== before) emit();
  };

  return {
    get: () => toasts,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    show(message: string, tone: Toast["tone"] = "ok") {
      // 같은 알림이 이미 떠 있으면 새로 쌓지 않는다.
      if (toasts.some((t) => t.message === message)) return;
      const id = nextId++;
      toasts = [...toasts, { id, message, tone }].slice(-MAX);
      emit();
      setTimer(() => dismiss(id), SHOW_MS);
    },
    dismiss,
  };
}

const store = createToastStore((fn, ms) => (typeof window === "undefined" ? 0 : window.setTimeout(fn, ms)));

export const toastStore = store;
/** 어디서든 부르는 알림. 예: toast("선물을 삭제했어요.") */
export const toast = (message: string, tone: Toast["tone"] = "ok") => store.show(message, tone);
