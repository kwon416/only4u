import { LIMITS } from "./limits.ts";
import { graphemeLength, isBlank } from "./text.ts";
import type { GiftDraft } from "./types.ts";

export type FieldError = { path: string; message: string };

function checkRequiredText(errors: FieldError[], path: string, label: string, objectParticle: "을" | "를", value: string, max: number) {
  if (isBlank(value)) {
    errors.push({ path, message: `${label}${objectParticle} 입력해 주세요.` });
    return;
  }
  const length = graphemeLength(value);
  if (length > max) {
    errors.push({ path, message: `${label}은(는) ${max}자까지 쓸 수 있어요. 지금 ${length}자예요.` });
  }
}

function checkOptionalText(errors: FieldError[], path: string, label: string, value: string, max: number) {
  const length = graphemeLength(value);
  if (length > max) {
    errors.push({ path, message: `${label}은(는) ${max}자까지 쓸 수 있어요. 지금 ${length}자예요.` });
  }
}

// 발행 가능 여부의 글·구성 규칙. 사진 소유권과 처리 완료(ready) 확인은 서버에서 따로 한다.
// 구조 검증(스키마)을 통과한 초안을 입력으로 받는다.
export function validateForPublish(draft: GiftDraft): FieldError[] {
  const errors: FieldError[] = [];

  checkRequiredText(errors, "recipientName", "받는 사람 별명", "을", draft.recipientName, LIMITS.name.max);
  checkRequiredText(errors, "senderName", "보내는 사람 별명", "을", draft.senderName, LIMITS.name.max);

  if (draft.photos.length < LIMITS.photos.min) {
    errors.push({ path: "photos", message: "사진을 1장 이상 넣어 주세요." });
  } else if (draft.photos.length > LIMITS.photos.max) {
    errors.push({ path: "photos", message: `사진은 ${LIMITS.photos.max}장까지 넣을 수 있어요.` });
  }

  const seenIds = new Set<string>();
  const seenAssets = new Set<string>();
  draft.photos.forEach((photo, index) => {
    if (seenIds.has(photo.id) || seenAssets.has(photo.assetId)) {
      errors.push({ path: `photos.${index}`, message: "같은 사진이 두 번 들어 있어요. 하나를 지워 주세요." });
    }
    seenIds.add(photo.id);
    seenAssets.add(photo.assetId);
    checkOptionalText(errors, `photos.${index}.caption`, `${index + 1}번째 사진 설명`, photo.caption, LIMITS.caption.max);
  });

  checkRequiredText(errors, "letter", "전하고 싶은 마음", "을", draft.letter, LIMITS.letter.max);
  checkOptionalText(errors, "giftHint", "하나 더 전하는 말", draft.giftHint, LIMITS.giftHint.max);

  return errors;
}
