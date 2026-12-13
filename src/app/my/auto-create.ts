// 소개 화면의 `선물 만들기`(/my?new=1)로 들어온 구글 사용자에게 유효한 선물이 없으면
// 목록을 거치지 않고 바로 새 선물을 만든다. 선물을 지운 직후나 `내 선물`로 직접 온 경우는 목록을 보여 준다.
export function shouldAutoCreate(input: {
  newParam: string | string[] | undefined;
  isAnonymous: boolean;
  gifts: { status: string; isExpired: boolean }[];
}): boolean {
  if (input.newParam !== "1" || input.isAnonymous) return false;
  return !input.gifts.some((g) => !g.isExpired && g.status !== "suspended");
}
