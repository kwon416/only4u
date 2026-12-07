import assert from "node:assert/strict";
import test from "node:test";
import { baseOrigin, publicConfig, shareToken, signedUploadUrl, viewCookie } from "./protocol.mjs";

test("주소는 HTTPS 또는 허용된 로컬 HTTP만 받으며 입력값을 오류에 남기지 않는다", () => {
  assert.equal(baseOrigin(["--base-url", "http://127.0.0.1:3000/"]), "http://127.0.0.1:3000");
  assert.equal(baseOrigin(["--base-url", "https://example.invalid"]), "https://example.invalid");
  for (const url of ["http://example.invalid", "https://example.invalid/g#sentinel",
    "https://example.invalid/?token=sentinel", "https://user:sentinel@example.invalid"]) {
    assert.throws(() => baseOrigin(["--base-url", url]), (error) =>
      !error.message.includes("sentinel") && !error.message.includes(url));
  }
});

test("Supabase 설정은 공개 키 두 항목만 읽고 비밀 키를 거절한다", () => {
  const values = {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_synthetic",
  };
  const env = new Proxy(values, {
    get(target, name) {
      assert.ok(Object.hasOwn(target, name));
      return target[name];
    },
  });
  assert.deepEqual(publicConfig(env), { url: "https://example.invalid", key: "sb_publishable_synthetic" });
  assert.throws(() => publicConfig({ ...values, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_sentinel" }),
    (error) => !error.message.includes("sentinel"));
});

test("공유 입력란 또는 유일한 RSC 값만 사용한다", () => {
  const base = "https://example.invalid";
  const a = "a".repeat(43);
  const b = "b".repeat(43);
  const input = (value) => `<input id="share-url" value="${value}"/>`;
  const chunk = (token) => `<script>self.__next_f.push([1,${JSON.stringify(`a:{"token":"${token}"}\n`)}])</script>`;
  assert.deepEqual(shareToken(input(`/g#${a}`), base), { token: a, source: "공유 입력란" });
  assert.equal(shareToken(input(`https://other.invalid/g#${a}`), base), null);
  assert.equal(shareToken(input(`https://other.invalid/g#${a}`) + chunk(a), base), null);
  assert.deepEqual(shareToken(input("링크를 준비하는 중…") + chunk(a) + chunk(a), base),
    { token: a, source: "공유 화면의 RSC 데이터" });
  assert.equal(shareToken(input("링크를 준비하는 중…") + chunk(a) + chunk(b), base), null);
});

test("서명 주소의 출처와 수신 세션의 범위를 검사한다", () => {
  const config = { url: "https://example.invalid" };
  const path = "/storage/v1/object/upload/sign/photos/test?token=synthetic";
  assert.equal(signedUploadUrl(config.url + path, config).pathname, path.split("?")[0]);
  assert.throws(() => signedUploadUrl("https://other.invalid" + path, config),
    (error) => !error.message.includes("synthetic"));
  const headers = new Headers();
  const id = "11111111-1111-4111-8111-111111111111";
  headers.append("Set-Cookie", `o4u_v_${id}=test.signature; HttpOnly; SameSite=Strict; Path=/api/view/media/${id}; Max-Age=3600`);
  const { valid, altered } = viewCookie(headers, id, false);
  assert.equal(altered.slice(0, -1), valid.slice(0, -1));
  assert.notEqual(altered.at(-1), valid.at(-1));
  assert.throws(() => viewCookie(headers, id, true));
  assert.throws(() => viewCookie(headers, "22222222-2222-4222-8222-222222222222", false));
});
