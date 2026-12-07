import type { LoadGiftResult, RenderGift } from "./types.ts";

export type OpeningState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "opened"; gift: RenderGift }
  | { status: "failed"; message: string; retryable: boolean };

export function beginOpening(state: OpeningState): { status: "loading" } | null {
  return state.status === "idle" || (state.status === "failed" && state.retryable)
    ? { status: "loading" }
    : null;
}

export function finishOpening(result: LoadGiftResult): OpeningState {
  return result.ok
    ? { status: "opened", gift: result.gift }
    : { status: "failed", message: result.message, retryable: result.retryable };
}

export function openError(): OpeningState {
  return {
    status: "failed",
    message: "선물을 열지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.",
    retryable: true,
  };
}
