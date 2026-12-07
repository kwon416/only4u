import { createServerClient } from "@supabase/ssr";

export class SmokeFailure extends Error {}

export function check(condition, reason) {
  if (!condition) throw new SmokeFailure(reason);
}

export const isId = (value) => typeof value === "string" &&
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export function baseOrigin(args) {
  check(args.length === 2 && args[0] === "--base-url", "--base-url에 서버 주소를 지정해 주세요.");
  let url;
  try { url = new URL(args[1]); } catch { throw new SmokeFailure("서버 주소 형식을 확인해 주세요."); }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  check(url.protocol === "https:" || (local && url.protocol === "http:"), "HTTP는 localhost와 127.0.0.1에서만 허용해요.");
  check(url.pathname === "/" && !url.search && !url.hash && !url.username && !url.password,
    "경로, 인증 정보, 쿼리와 해시를 뺀 서버 주소를 입력해 주세요.");
  return url.origin;
}

export function publicConfig(env) {
  const rawUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  check(rawUrl && key, "Supabase 공개 URL과 공개 키 환경변수를 확인해 주세요.");
  // 기존 anon JWT도 지원한다. service_role JWT와 비밀 키는 보내지 않는다.
  let legacyAnon = false;
  try {
    const parts = key.split(".");
    legacyAnon = parts.length === 3 &&
      JSON.parse(Buffer.from(parts[1], "base64url").toString()).role === "anon";
  } catch { /* 공개 키 형식 검사에서 처리한다. */ }
  check(key.startsWith("sb_publishable_") || legacyAnon, "Supabase 공개 키 형식인지 확인해 주세요.");
  return { url: baseOrigin(["--base-url", rawUrl]), key };
}

export async function safeFetch(url, options) {
  try {
    return await fetch(url, { ...options, redirect: "manual", signal: AbortSignal.timeout(45_000) });
  } catch {
    // 네트워크 오류 원문에는 서명 URL 등 요청 정보가 들어갈 수 있다.
    throw new SmokeFailure("요청을 완료하지 못했어요. 서버 주소와 연결을 확인해 주세요.");
  }
}

export function anonymousClient(config) {
  const jar = new Map();
  let authStatus;
  const client = createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll: (entries) => {
        for (const { name, value, options } of entries) {
          if (!value || options?.maxAge === 0) jar.delete(name);
          else jar.set(name, value);
        }
      },
    },
    global: { fetch: async (url, options) => {
      const response = await safeFetch(url, options);
      authStatus = response.status;
      return response;
    } },
  });
  return {
    client,
    status: () => authStatus,
    cookie: () => Array.from(jar, ([name, value]) => `${name}=${value}`).join("; "),
    clear: () => jar.clear(),
  };
}

export async function quietAuth(action) {
  // Auth SDK의 자체 로그는 앱 응답의 원문을 포함할 수 있으므로 순차 Auth 호출에서만 끈다.
  const levels = ["error", "warn", "info", "log", "debug"];
  const original = levels.map((level) => console[level]);
  try {
    for (const level of levels) console[level] = () => {};
    return await action();
  } finally {
    for (const [index, level] of levels.entries()) console[level] = original[index];
  }
}

export function appRequest(base, path, { method = "GET", cookie, body, origin = base, revision } = {}) {
  check(path.startsWith("/") && !path.startsWith("//"), "앱 요청 경로를 확인해 주세요.");
  const url = new URL(path, base);
  check(url.origin === base, "앱 요청은 같은 서버 주소로만 보낼 수 있어요.");
  const headers = new Headers();
  if (cookie) headers.set("Cookie", cookie);
  if (method !== "GET") {
    headers.set("Origin", origin);
    headers.set("Sec-Fetch-Site", "same-origin");
  }
  if (revision !== undefined) headers.set("If-Match", `"${revision}"`);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  return safeFetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

export function signedUploadUrl(value, config) {
  let url;
  try { url = new URL(value); } catch { throw new SmokeFailure("서명 업로드 주소가 올바르지 않아요."); }
  check(url.origin === config.url && !url.username && !url.password && !url.hash &&
    url.pathname.startsWith("/storage/v1/object/upload/sign/"), "설정한 Supabase의 서명 업로드 주소인지 확인해 주세요.");
  return url;
}

export function shareToken(html, base) {
  // 링크가 서버에서 렌더링되는 경우에는 공유 입력란만 읽는다.
  const input = [...html.matchAll(/<input\b[^>]*>/gi)].find(([tag]) => /\sid="share-url"/.test(tag))?.[0];
  if (!input) return null;
  const link = /\svalue="([^"]*)"/.exec(input)?.[1];
  if (link && link !== "링크를 준비하는 중…") {
    const [path, token, extra] = link.split("#");
    if (extra === undefined && /^[\w-]{43}$/.test(token ?? "") && (path === "/g" || path === `${base}/g`)) {
      return { token, source: "공유 입력란" };
    }
    return null;
  }
  // 현재 ShareActions는 hydration 이후 링크를 조립한다. 중복된 RSC 청크는 같은 값일 때만 허용한다.
  const values = new Set();
  for (const [, json] of html.matchAll(/self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g)) {
    const chunk = JSON.parse(json);
    for (const [, token] of chunk.matchAll(/"token"\s*:\s*"([\w-]{43})"/g)) values.add(token);
  }
  return values.size === 1 ? { token: [...values][0], source: "공유 화면의 RSC 데이터" } : null;
}

export function viewCookie(headers, publication, secure) {
  const lines = headers.getSetCookie();
  check(lines.length === 1, "수신 쿠키가 정확히 1개여야 해요.");
  const [pair, ...parts] = lines[0].split(";").map((part) => part.trim());
  const attrs = new Map(parts.map((part) => {
    const [key, ...value] = part.split("=");
    return [key.toLowerCase(), value.join("=")];
  }));
  const name = `o4u_v_${publication}`;
  const value = pair.startsWith(`${name}=`) ? pair.slice(name.length + 1) : "";
  check(/^[\w-]+\.[\w-]+$/.test(value) && attrs.has("httponly") &&
    attrs.get("samesite")?.toLowerCase() === "strict" &&
    attrs.get("path") === `/api/view/media/${publication}` && attrs.get("max-age") === "3600" &&
    (!secure || attrs.has("secure")), "수신 쿠키의 이름·경로·보안 속성을 확인해 주세요.");
  const changed = value.endsWith("A") ? "B" : "A";
  return { valid: pair, altered: `${name}=${value.slice(0, -1)}${changed}` };
}
