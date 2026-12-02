// 구글은 앱 내장 브라우저(웹뷰)에서 로그인을 막는다. 대표적인 인앱 브라우저를 사용자 에이전트로 감지한다.
export type InAppBrowser = "kakaotalk" | "naver" | "instagram" | "facebook" | "line" | "other-webview" | null;

export function detectInAppBrowser(userAgent: string | null | undefined): InAppBrowser {
  const ua = userAgent ?? "";
  if (/KAKAOTALK/i.test(ua)) return "kakaotalk";
  if (/NAVER\(inapp/i.test(ua)) return "naver";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
  if (/\bLine\//i.test(ua)) return "line";
  // 안드로이드 웹뷰 표시("; wv)")
  if (/Android/i.test(ua) && /; wv\)/i.test(ua)) return "other-webview";
  return null;
}

// 카카오톡 인앱 브라우저에서 같은 주소를 기본 브라우저로 여는 링크.
export function kakaoOpenExternalUrl(url: string): string {
  return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
}
