// 방문 통계를 세는 공개 화면. 받는 화면(/g)과 만드는 사람의 화면(작성·공유·내 선물)은 개인 페이지라 세지 않는다.
// 새 화면은 여기에 적기 전까지 통계에서 빠진다.
const PUBLIC_PAGES: readonly string[] = ["/", "/start", "/privacy", "/report"];

export const isPublicPage = (pathname: string | null) => pathname !== null && PUBLIC_PAGES.includes(pathname);

// 통계로 보낼 주소를 정한다. 공개 화면이 아니면 null(보내지 않음), 맞으면 ?와 # 뒤를 모두 지운다.
export function publicPageUrl(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const { origin, pathname } = new URL(url);
  return isPublicPage(pathname) ? origin + pathname : null;
}
