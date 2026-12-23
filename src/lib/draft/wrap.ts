// 카드 디자인: 테마(표지·색·배경 효과)와 마무리 연출을 묶은 것. 보내는 사람이 미리보기에서 하나 고른다.
// 값을 바꾸면 docs/gift-draft.schema.json과 DB 함수 assert_draft_shape도 함께 바꾼다.
export const WRAP_IDS = ["snow-night", "red-ribbon", "fireplace"] as const;

export type WrapId = (typeof WRAP_IDS)[number];

/** 포장 필드가 없는 기존 초안·공개본도 이 포장으로 본다. */
export const DEFAULT_WRAP: WrapId = "snow-night";

export function isWrapId(v: unknown): v is WrapId {
  return typeof v === "string" && (WRAP_IDS as readonly string[]).includes(v);
}

/** 읽기 경로용: 없거나 모르는 값이면 기본 포장. */
export function wrapOrDefault(v: unknown): WrapId {
  return isWrapId(v) ? v : DEFAULT_WRAP;
}
