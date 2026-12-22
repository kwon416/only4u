import { randomBytes, randomUUID } from "node:crypto";
import sharp from "sharp";
import {
  SmokeFailure, anonymousClient, appRequest, baseOrigin, check, isId,
  publicConfig, quietAuth, safeFetch, shareToken, signedUploadUrl, viewCookie,
} from "./protocol.mjs";

const day = 24 * 60 * 60 * 1000;
const cover = { recipientName: "눈사람", senderName: "루돌프" };
const letter = "종이별을 접었어요. 🎄\n\n따뜻한 크리스마스 보내세요. ⛄";
const giftHint = "별이 그려진 종이 상자를 열어 보세요.";

async function fixture(width, height, format, background) {
  const image = await sharp({ create: { width, height, channels: 3, background } }).toFormat(format).toBuffer();
  return { image, width, height, mime: `image/${format}` };
}

class Run {
  failed = false;

  async step(label, action, { continueOnFailure = false } = {}) {
    let status = "—";
    const track = (value) => { if (Number.isInteger(value) && value >= 100 && value <= 599) status = value; };
    const expect = async (request, wanted) => {
      const response = await request;
      track(response.status);
      if (response.status !== wanted) {
        await response.body?.cancel();
        throw new SmokeFailure(`기대한 HTTP 상태는 ${wanted}예요.`);
      }
      return response;
    };
    try {
      const { value, reason = "기대 결과 확인" } = await action({ expect, track }) ?? {};
      console.log(`통과 · ${label} · ${status} · ${reason}`);
      return value;
    } catch (error) {
      this.failed = true;
      // 응답·URL·Error 원문을 출력하지 않는다. SmokeFailure는 이 스크립트의 고정 문구만 담는다.
      const reason = error instanceof SmokeFailure ? error.message : "응답 또는 실행 환경을 확인해 주세요.";
      console.log(`실패 · ${label} · ${status} · ${reason}`);
      if (!continueOnFailure) throw error;
    }
  }
}

const options = { continueOnFailure: true };
const json = async (response) => {
  try { return await response.json(); } catch { throw new SmokeFailure("JSON 응답을 읽지 못했어요."); }
};
const cacheDirectives = (response) =>
  (response.headers.get("cache-control") ?? "").toLowerCase().split(",").map((d) => d.trim()).filter(Boolean);
const noStore = (response) => cacheDirectives(response).includes("no-store");
// 제작자 사진: 본인 브라우저에만 잠시 보관(private, max-age)하는 것이 의도한 정책이다(PR 8 성능 개선).
// 공용 캐시에 남는 지시(public, s-maxage)가 없고 쿠키별로 나뉘는지(Vary: Cookie)만 확인한다.
const ownerPrivate = (response) => {
  const directives = cacheDirectives(response);
  const vary = (response.headers.get("vary") ?? "").toLowerCase().split(",").map((v) => v.trim());
  return directives.includes("private") && !directives.includes("public") &&
    !directives.some((d) => d.startsWith("s-maxage")) && vary.includes("cookie");
};
const CACHE_RULES = {
  owner: { test: ownerPrivate, hint: "image/webp와 private 캐시(public·s-maxage 없음, Vary: Cookie) 응답인지 확인해 주세요." },
  recipient: { test: noStore, hint: "image/webp와 no-store 응답인지 확인해 주세요." },
};
// Vercel은 압축 응답의 ETag를 약한 형식(W/"n")으로 바꾼다. 앱은 본문의 revision을 쓴다.
const etagMatches = (response, revision) =>
  (response.headers.get("etag") ?? "").replace(/^W\//, "") === `"${revision}"`;
const identity = (value) => value?.recipientName === cover.recipientName && value?.senderName === cover.senderName;

async function webp(response, dimensions, audience) {
  const rule = CACHE_RULES[audience];
  check(response.headers.get("content-type")?.split(";")[0] === "image/webp" && rule.test(response), rule.hint);
  const info = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  check(info.format === "webp" && info.width === dimensions.width && info.height === dimensions.height,
    "표시용 WebP 크기가 처리 응답과 달라요.");
}

async function signIn(run, label, session, active, stepOptions) {
  await run.step(label, async ({ track }) => {
    const { data, error } = await quietAuth(() => session.client.auth.signInAnonymously());
    track(error?.status ?? session.status());
    if (data?.user) active.add(session);
    check(!error && data?.user?.is_anonymous && session.cookie(),
      "익명 로그인을 할 수 없어요. 공개 설정과 시간당 요청 제한을 확인해 주세요.");
    return { reason: "익명 세션과 메모리 쿠키 확인" };
  }, stepOptions);
}

async function uploadPhotos(run, config, owner, giftId) {
  const photos = [];
  for (const [index, spec] of [[1600, 1000, "jpeg", "#174b3b"], [900, 1400, "png", "#9d303c"]].entries()) {
    const label = index === 0 ? "가로 JPEG" : "세로 PNG";
    const source = await run.step(`${label} 합성`, async () => ({ value: await fixture(...spec) }));
    const asset = await run.step(`${label} 업로드 자리`, async ({ expect }) => {
      const result = await json(await expect(owner("/api/assets", {
        method: "POST", body: { giftId, mime: source.mime, bytes: source.image.length },
      }), 201));
      check(isId(result.assetId), "사진 식별자 형식이 올바르지 않아요.");
      return { value: { id: result.assetId, url: signedUploadUrl(result.uploadUrl, config) } };
    });
    await run.step(`${label} 원본 업로드`, async ({ expect }) => {
      const response = await expect(safeFetch(asset.url, {
        method: "PUT", headers: { "Content-Type": source.mime }, body: source.image,
      }), 200);
      await response.body?.cancel();
    });
    const size = await run.step(`${label} 처리`, async ({ expect }) => {
      const result = await json(await expect(owner(`/api/assets/${asset.id}/process`, { method: "POST" }), 200));
      check(result.state === "ready" && result.width === source.width && result.height === source.height &&
        Math.max(result.width, result.height) <= 1600, "준비 상태와 가로·세로 처리 크기를 확인해 주세요.");
      return { value: { width: result.width, height: result.height }, reason: "ready · 긴 변 1600px 이하" };
    });
    photos.push({ assetId: asset.id, id: randomUUID(), caption: index ? "" : "합성 크리스마스 사진 🎄", ...size });
  }
  for (const [index, photo] of photos.entries()) {
    await run.step(`제작자 사진 ${index + 1}`, async ({ expect }) => {
      await webp(await expect(owner(`/api/assets/${photo.assetId}/image`), 200), photo, "owner");
      return { reason: "WebP 크기와 제작자 전용 캐시 확인" };
    });
  }
  return photos;
}

async function createAndPublish(run, owner, config, state, created) {
  const create = async (expect, status) => {
    const response = await owner("/api/gifts", { method: "POST" });
    let captured;
    if (response.ok) {
      // 제한 검사가 잘못 통과하거나 상태 코드가 바뀐 경우에도 생긴 선물을 정리한다.
      try {
        captured = await json(response.clone());
        if (isId(captured?.giftId)) {
          created.add(captured.giftId);
          state.createResponsePending = false;
        }
      } catch { /* 목록을 통해 생성 여부를 확인한다. */ }
    } else if (response.status < 500) {
      state.createResponsePending = false;
    }
    await expect(response, status);
    if (captured) {
      await response.body?.cancel();
      return captured;
    }
    return json(response);
  };
  const giftId = await run.step("시험 선물 생성", async ({ expect }) => {
    state.createResponsePending = true;
    const { giftId } = await create(expect, 201);
    check(isId(giftId), "선물 식별자 형식이 올바르지 않아요.");
    return { value: giftId };
  });
  await run.step("익명 선물 한 개 제한", async ({ expect }) => {
    state.createResponsePending = true;
    const body = await create(expect, 429);
    check(body.code === "anonymous_gift_limit", "익명 선물 수 제한 오류가 필요해요.");
    return { reason: "anonymous_gift_limit 확인" };
  });
  const photos = await uploadPhotos(run, config, owner, giftId);
  const giftPath = `/api/gifts/${giftId}`;
  const draftPath = `${giftPath}/draft`;
  const document = {
    schemaVersion: 1, rendererVersion: "xmas-v1", ...cover, letter, giftHint,
    photos: photos.map(({ id, assetId, caption }) => ({ id, assetId, caption })),
  };
  const old = await run.step("초안 기준 revision 조회", async ({ expect }) => {
    const response = await expect(owner(draftPath), 200);
    const { revision } = await json(response);
    check(Number.isSafeInteger(revision) && revision >= 1 && etagMatches(response, revision),
      "초안 revision과 ETag가 일치해야 해요.");
    return { value: revision };
  });
  const save = { method: "PATCH", revision: old, body: { document } };
  const revision = await run.step("초안 저장", async ({ expect }) => {
    const response = await expect(owner(draftPath, save), 200);
    const { revision } = await json(response);
    check(revision === old + 1 && etagMatches(response, revision), "저장 후 새 revision을 확인해 주세요.");
    return { value: revision };
  });
  await run.step("초안 재조회와 복원", async ({ expect }) => {
    const saved = await json(await expect(owner(draftPath), 200));
    check(saved.revision === revision && identity(saved.document) && saved.document.letter === letter &&
      saved.document.giftHint === giftHint && saved.document.photos?.length === photos.length &&
      photos.every((photo, i) => {
        const actual = saved.document.photos[i];
        return actual?.id === photo.id && actual.assetId === photo.assetId && actual.caption === photo.caption;
      }), "저장한 사진 순서·설명·편지·힌트가 달라요.");
  });
  await run.step("이전 revision 저장 충돌", async ({ expect }) => {
    const body = await json(await expect(owner(draftPath, save), 409));
    check(body.code === "conflict" && body.currentRevision === revision, "충돌의 currentRevision을 확인해 주세요.");
  });
  const publishPath = `${giftPath}/publish`;
  const publish = { method: "POST", body: { revision, idempotencyKey: randomUUID() } };
  const published = await run.step("발행과 익명 만료일", async ({ expect }) => {
    const result = await json(await expect(owner(publishPath, publish), 200));
    check(isId(result.publicationId) && result.revision === revision &&
      Math.abs(Date.parse(result.expiresAt) - (Date.now() + 7 * day)) <= 60 * 60 * 1000,
    "발행 결과와 7일 만료 시각을 확인해 주세요.");
    return { value: result, reason: "같은 초안 revision과 7일 만료 확인" };
  });
  await run.step("같은 멱등 키 재발행", async ({ expect }) => {
    const result = await json(await expect(owner(publishPath, publish), 200));
    check(result.publicationId === published.publicationId && result.expiresAt === published.expiresAt &&
      result.revision === revision, "같은 멱등 키가 같은 공개본을 반환해야 해요.");
  });
  await run.step("이전 revision 발행 충돌", async ({ expect }) => {
    const result = await json(await expect(owner(publishPath, {
      method: "POST", body: { revision: old, idempotencyKey: randomUUID() },
    }), 409));
    check(result.code === "conflict" && result.currentRevision === revision, "발행 충돌의 currentRevision을 확인해 주세요.");
  });
  return { giftId, giftPath, draftPath, publishPath, publish, save, photos, publication: published.publicationId };
}

async function receive(run, base, owner, state) {
  const token = await run.step("공유 화면에서 링크 확인", async ({ expect }) => {
    const html = await (await expect(owner(`/share/${state.giftId}`), 200)).text();
    const share = shareToken(html, base);
    check(share, "공유 화면에서 유일한 선물 링크 정보를 찾지 못했어요.");
    return { value: share.token, reason: `${share.source} 확인, 비밀값 출력 생략` };
  });
  const receive = (path, opts) => appRequest(base, path, opts);
  await run.step("수신 HTML과 공통 메타데이터", async ({ expect }) => {
    const page = await expect(receive("/g"), 200);
    const html = await page.text();
    check(page.headers.get("x-robots-tag")?.split(",").some((part) => part.trim().toLowerCase() === "noindex") &&
      page.headers.get("referrer-policy") === "no-referrer" && page.headers.getSetCookie().length === 0,
    "수신 페이지의 색인·리퍼러·쿠키 설정을 확인해 주세요.");
    check(!html.includes(cover.recipientName) && !html.includes(cover.senderName),
      "수신 HTML에 시험 별명이 포함됐어요.");
    check(/<meta\b[^>]*\bproperty="og:image"[^>]*\bcontent="[^"]+"[^>]*>/i.test(html),
      "수신 HTML에 og:image가 없어요.");
    return { reason: "noindex·no-referrer·og:image, 별명과 쿠키 없음" };
  }, options);
  const view = (kind, value = token, origin = base) => receive(`/api/view/${kind}`, {
    method: "POST", body: { token: value }, origin,
  });
  await run.step("개봉 전 표지", async ({ expect }) => {
    const response = await expect(view("cover"), 200);
    const result = await json(response);
    check(Object.keys(result).length === 1 && identity(result.cover) &&
      Object.keys(result.cover).length === 2 && response.headers.getSetCookie().length === 0,
    "표지에는 두 별명만 있고 수신 쿠키가 없어야 해요.");
  });
  const media = state.photos.map(({ assetId }) => `/api/view/media/${state.publication}/${assetId}`);
  const cookies = await run.step("개봉과 수신 세션", async ({ expect }) => {
    const response = await expect(view("open"), 200);
    const { gift } = await json(response);
    check(identity(gift) && gift.letter === letter && gift.giftHint === giftHint && gift.photos?.length === 2 &&
      state.photos.every((photo, i) => {
        const actual = gift.photos[i];
        return actual.id === photo.id && actual.src === media[i] && actual.caption === photo.caption &&
          actual.width === photo.width && actual.height === photo.height;
      }), "개봉 내용의 사진 순서·설명·크기·편지·힌트를 확인해 주세요.");
    return { value: viewCookie(response.headers, state.publication, base.startsWith("https:")),
      reason: "사진 두 장·줄바꿈·이모지·힌트와 수신 쿠키 속성 확인" };
  });
  for (const [index, path] of media.entries()) {
    await run.step(`수신 사진 ${index + 1}`, async ({ expect }) => {
      await webp(await expect(receive(path, { cookie: cookies.valid }), 200), state.photos[index], "recipient");
    });
    await denied(run, `쿠키 없는 사진 ${index + 1}`, () => receive(path));
    await denied(run, `변조된 쿠키 사진 ${index + 1}`, () => receive(path, { cookie: cookies.altered }));
  }
  let invalid = randomBytes(32).toString("base64url");
  if (invalid === token) invalid = (invalid[0] === "A" ? "B" : "A") + invalid.slice(1);
  await run.step("틀린 공유 비밀값", async ({ expect }) => {
    const response = await expect(view("cover", invalid), 404);
    check((await json(response)).code === "unavailable", "중립적인 unavailable 오류를 기대해요.");
  });
  await run.step("다른 출처의 표지 요청", async ({ expect }) => {
    await (await expect(view("cover", token, "https://different-origin.invalid"), 403)).body?.cancel();
  });
  return { view, media, cookie: cookies.valid };
}

async function denied(run, label, request) {
  return run.step(label, async ({ expect }) => {
    await (await expect(request(), 404)).body?.cancel();
  }, options);
}

async function main() {
  const run = new Run();
  const sessions = [];
  const active = new Set();
  const created = new Set();
  const state = { createResponsePending: false };
  let owner;
  try {
    const { base, config } = await run.step("실행 설정", async () => ({
      value: { base: baseOrigin(process.argv.slice(2)), config: publicConfig(process.env) },
    }));
    const creator = anonymousClient(config);
    sessions.push(creator);
    await signIn(run, "제작자 익명 로그인", creator, active);
    owner = (path, opts) => appRequest(base, path, { ...opts, cookie: creator.cookie() });
    const gift = await createAndPublish(run, owner, config, state, created);
    const receiver = await receive(run, base, owner, gift);

    const outsider = anonymousClient(config);
    sessions.push(outsider);
    await signIn(run, "두 번째 익명 로그인", outsider, active, options);
    if (active.has(outsider)) {
      const other = (path, opts) => appRequest(base, path, { ...opts, cookie: outsider.cookie() });
      await denied(run, "다른 세션의 초안 조회", () => other(gift.draftPath));
      await denied(run, "다른 세션의 초안 저장", () => other(gift.draftPath, gift.save));
      await denied(run, "다른 세션의 선물 삭제", () => other(gift.giftPath, { method: "DELETE" }));
      await denied(run, "다른 세션의 발행", () => other(gift.publishPath, gift.publish));
      for (const [index, photo] of gift.photos.entries()) {
        await denied(run, `다른 세션의 사진 ${index + 1}`, () => other(`/api/assets/${photo.assetId}/image`));
      }
    }
    await run.step("제작자 선물 삭제", async ({ expect }) => {
      await expect(owner(gift.giftPath, { method: "DELETE" }), 204);
      created.delete(gift.giftId);
    });
    for (const kind of ["cover", "open"]) {
      await denied(run, kind === "cover" ? "삭제 후 표지 차단" : "삭제 후 개봉 차단", () => receiver.view(kind));
    }
    await denied(run, "삭제 후 제작자 초안 차단", () => owner(gift.draftPath));
    for (const [index, photo] of gift.photos.entries()) {
      await denied(run, `삭제 후 수신 사진 ${index + 1} 차단`, () =>
        appRequest(base, receiver.media[index], { cookie: receiver.cookie }));
      await denied(run, `삭제 후 제작자 사진 ${index + 1} 차단`, () => owner(`/api/assets/${photo.assetId}/image`));
    }
  } catch {
    // 단계에서 이미 안전하게 실패를 출력했다. 원본 예외를 출력하지 않는다.
    if (!run.failed) {
      run.failed = true;
      console.log("실패 · 실행 · — · 스크립트 실행 환경을 확인해 주세요.");
    }
  } finally {
    if (owner && state.createResponsePending) {
      await run.step("생성 결과가 불분명한 선물 확인", async ({ expect }) => {
        // 이 실행에서 새로 만든 익명 계정의 선물만 조회한다.
        const { gifts } = await json(await expect(owner("/api/gifts"), 200));
        check(Array.isArray(gifts), "제작자 선물 목록을 확인해 주세요.");
        for (const gift of gifts) if (isId(gift.giftId)) created.add(gift.giftId);
      }, options);
    }
    if (owner) {
      for (const id of created) {
        await run.step("시험 선물 정리", async ({ expect }) => {
          await expect(owner(`/api/gifts/${id}`, { method: "DELETE" }), 204);
          created.delete(id);
        }, options);
      }
    }
    for (const [index, session] of sessions.entries()) {
      await run.step(`익명 세션 ${index + 1} 로그아웃`, async ({ track }) => {
        try {
          const { error } = await quietAuth(() => session.client.auth.signOut({ scope: "local" }));
          track(error?.status ?? session.status());
          check(!error, "로그아웃 요청을 확인해 주세요.");
        } finally {
          session.clear();
        }
      }, options);
    }
    console.log(`안내 · 시험 데이터 · — · 익명 사용자 생성 확인 ${active.size}명(실행당 최대 2명), 공개 키로 계정 삭제 불가`);
  }
  process.exitCode = run.failed ? 1 : 0;
}

await main();
