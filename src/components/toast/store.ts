// 화면 아래에 잠깐 떴다 사라지는 알림(토스트) 목록. 화면 코드(Toaster)는 이 목록을 그리기만 한다.

/** 알림 안의 버튼(예: 되돌리기). 한 번 누르면 알림이 닫힌다. */
export type ToastAction = { label: string; onClick: () => void };

export type Toast = { id: number; message: string; tone: "ok" | "bad"; action?: ToastAction };

const SHOW_MS = 3200;
// 버튼이 있는 알림은 읽고 누를 시간을 더 준다.
const ACTION_MS = 10_000;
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
    show(message: string, tone: Toast["tone"] = "ok", action?: ToastAction): number | null {
      // 같은 알림이 이미 떠 있으면 새로 쌓지 않는다. 버튼이 있으면 각각 다른 일을 하므로 따로 쌓는다.
      if (!action && toasts.some((t) => t.message === message)) return null;
      const id = nextId++;
      toasts = [...toasts, { id, message, tone, action }].slice(-MAX);
      emit();
      setTimer(() => dismiss(id), action ? ACTION_MS : SHOW_MS);
      return id;
    },
    dismiss,
  };
}

const store = createToastStore((fn, ms) => (typeof window === "undefined" ? 0 : window.setTimeout(fn, ms)));

export const toastStore = store;
/** 어디서든 부르는 알림. 예: toast("선물을 삭제했어요.") */
export const toast = (message: string, tone: Toast["tone"] = "ok", action?: ToastAction) => store.show(message, tone, action);
