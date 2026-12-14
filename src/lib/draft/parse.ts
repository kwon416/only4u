import { LIMITS } from "./limits.ts";
import { normalizeText } from "./text.ts";
import { DEFAULT_WRAP, isWrapId } from "./wrap.ts";
import { RENDERER_VERSION, SCHEMA_VERSION, type DraftPhoto, type GiftDraft } from "./types.ts";

// docs/gift-draft.schema.json과 같은 구조 검증. 서버가 저장 전에 반드시 거친다.
// 초안이므로 빈 문자열·사진 0장을 허용한다. 글자 수 상한은 발행 검증(validate.ts)이 맡고,
// 여기서는 스키마의 전송 방어 상한(code point 기준 maxLength)만 확인한다.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const CODE_POINT_CAPS = {
  recipientName: 640,
  senderName: 640,
  caption: 2560,
  letter: 64000,
  giftHint: 6400,
} as const;

const TOP_KEYS = ["schemaVersion", "rendererVersion", "recipientName", "senderName", "photos", "letter", "giftHint"];
// wrap은 선택 키다(포장 도입 전 문서에는 없다). 그 밖의 추가 키는 거부한다.
const OPTIONAL_TOP_KEYS = ["wrap"];
const PHOTO_KEYS = ["id", "assetId", "caption"];

export type ParseResult = { ok: true; value: GiftDraft } | { ok: false; path: string };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function hasExactKeys(obj: Record<string, unknown>, keys: string[]): boolean {
  const own = Object.keys(obj);
  return own.length === keys.length && keys.every((k) => Object.hasOwn(obj, k));
}

function codePoints(value: string): number {
  return Array.from(value).length;
}

function readText(value: unknown, cap: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = normalizeText(value);
  return codePoints(normalized) <= cap ? normalized : null;
}

function readUuid(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const lower = value.toLowerCase();
  return UUID.test(lower) ? lower : null;
}

export function parseDraftDocument(input: unknown): ParseResult {
  if (!isPlainObject(input)) return { ok: false, path: "" };
  const required = Object.fromEntries(Object.entries(input).filter(([k]) => !OPTIONAL_TOP_KEYS.includes(k)));
  if (!hasExactKeys(required, TOP_KEYS)) return { ok: false, path: "" };
  if (Object.hasOwn(input, "wrap") && !isWrapId(input.wrap)) return { ok: false, path: "wrap" };
  const wrap = isWrapId(input.wrap) ? input.wrap : DEFAULT_WRAP;
  if (input.schemaVersion !== SCHEMA_VERSION) return { ok: false, path: "schemaVersion" };
  if (input.rendererVersion !== RENDERER_VERSION) return { ok: false, path: "rendererVersion" };

  const recipientName = readText(input.recipientName, CODE_POINT_CAPS.recipientName);
  if (recipientName === null) return { ok: false, path: "recipientName" };
  const senderName = readText(input.senderName, CODE_POINT_CAPS.senderName);
  if (senderName === null) return { ok: false, path: "senderName" };
  const letter = readText(input.letter, CODE_POINT_CAPS.letter);
  if (letter === null) return { ok: false, path: "letter" };
  const giftHint = readText(input.giftHint, CODE_POINT_CAPS.giftHint);
  if (giftHint === null) return { ok: false, path: "giftHint" };

  if (!Array.isArray(input.photos) || input.photos.length > LIMITS.photos.max) return { ok: false, path: "photos" };
  const photos: DraftPhoto[] = [];
  for (const [index, raw] of input.photos.entries()) {
    if (!isPlainObject(raw) || !hasExactKeys(raw, PHOTO_KEYS)) return { ok: false, path: `photos.${index}` };
    const id = readUuid(raw.id);
    if (id === null) return { ok: false, path: `photos.${index}.id` };
    const assetId = readUuid(raw.assetId);
    if (assetId === null) return { ok: false, path: `photos.${index}.assetId` };
    const caption = readText(raw.caption, CODE_POINT_CAPS.caption);
    if (caption === null) return { ok: false, path: `photos.${index}.caption` };
    photos.push({ id, assetId, caption });
  }

  return {
    ok: true,
    value: { schemaVersion: SCHEMA_VERSION, rendererVersion: RENDERER_VERSION, recipientName, senderName, photos, letter, giftHint, wrap },
  };
}
