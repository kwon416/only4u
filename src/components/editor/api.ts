"use client";

// 편집기 ↔ 초안 API. 응답을 자동 저장 상태 기계의 결과 형식으로 바꾼다.
import type { GiftDraft } from "@/lib/draft/types";
import type { LoadedDraft } from "@/lib/draft/load";
import type { SaveResult } from "./autosave";

export type SaveExtra = { draftExpiresAt: string };

const NETWORK_MESSAGE = "인터넷 연결을 확인해 주세요. 입력한 내용은 이 화면에 그대로 있어요.";

async function readMessage(response: Response): Promise<string | null> {
  try {
    const body = await response.json();
    return typeof body?.message === "string" ? body.message : null;
  } catch {
    return null;
  }
}

export async function saveDraft(giftId: string, doc: GiftDraft, revision: number): Promise<SaveResult<SaveExtra>> {
  let response: Response;
  try {
    response = await fetch(`/api/gifts/${giftId}/draft`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "If-Match": `"${revision}"` },
      body: JSON.stringify({ document: doc }),
    });
  } catch {
    return { ok: false, kind: "network", message: NETWORK_MESSAGE };
  }

  if (response.ok) {
    const body = await response.json();
    return { ok: true, revision: body.revision, extra: { draftExpiresAt: body.draftExpiresAt } };
  }
  const message = (await readMessage(response)) ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";
  if (response.status === 409) return { ok: false, kind: "conflict", message };
  if ([401, 403, 404, 410].includes(response.status)) return { ok: false, kind: "gone", message };
  if ([400, 413, 422, 428].includes(response.status)) return { ok: false, kind: "invalid", message };
  return { ok: false, kind: "server", message };
}

export async function loadDraft(giftId: string): Promise<{ ok: true; draft: LoadedDraft } | { ok: false; message: string }> {
  try {
    const response = await fetch(`/api/gifts/${giftId}/draft`, { cache: "no-store" });
    if (response.ok) return { ok: true, draft: (await response.json()) as LoadedDraft };
    return { ok: false, message: (await readMessage(response)) ?? "서버 버전을 불러오지 못했어요. 다시 시도해 주세요." };
  } catch {
    return { ok: false, message: NETWORK_MESSAGE };
  }
}

export type PublishResult =
  | { ok: true; expiresAt: string }
  | { ok: false; kind: "network" | "conflict" | "gone" | "invalid" | "server"; message: string; issues?: Array<{ path: string; message: string }> };

// 발행. 같은 시도의 재요청에는 같은 idempotencyKey를 보낸다.
export async function publishGift(giftId: string, revision: number, idempotencyKey: string): Promise<PublishResult> {
  let response: Response;
  try {
    response = await fetch(`/api/gifts/${giftId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revision, idempotencyKey }),
    });
  } catch {
    return { ok: false, kind: "network", message: "인터넷 연결을 확인한 뒤 다시 발행해 주세요. 아직 발행되지 않았을 수 있어요." };
  }
  const body = await response.json().catch(() => null);
  if (response.ok && typeof body?.expiresAt === "string") return { ok: true, expiresAt: body.expiresAt };
  const message = typeof body?.message === "string" ? body.message : "발행하지 못했어요. 잠시 후 다시 시도해 주세요.";
  const issues = Array.isArray(body?.issues) ? body.issues : undefined;
  if (response.status === 409) return { ok: false, kind: "conflict", message };
  if ([401, 403, 404, 410].includes(response.status)) return { ok: false, kind: "gone", message };
  if ([400, 413, 422, 428].includes(response.status)) return { ok: false, kind: "invalid", message, issues };
  return { ok: false, kind: "server", message };
}
