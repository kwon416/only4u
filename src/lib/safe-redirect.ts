// 로그인 후 이동할 경로는 같은 사이트 안의 상대 경로만 허용한다(열린 리다이렉트 방지).
export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  const path = raw.split(/[?#]/, 1)[0];
  if (/[\t\r\n\\]/.test(path) || /^\/%(?:2f|5c)/i.test(path)) return fallback;
  return raw;
}
