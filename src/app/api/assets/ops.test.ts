import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { NextRequest, NextResponse } from "next/server.js";
import { parseCommand, parseToken } from "../../../../scripts/ops/moderation-input.mjs";
import { photoFailure } from "../../../lib/upload/messages.ts";
import * as storageLimit from "../../../../scripts/ops/storage-limit.mjs";

const fixtureToken = "a".repeat(43);
const giftId = "11111111-1111-4111-8111-111111111111";

test("운영자 입력은 전체 공유 링크 또는 토큰을 한 줄로 읽는다", () => {
  assert.equal(parseToken(` https://only4u.example/g#${fixtureToken}\r\n`), fixtureToken);
  assert.equal(parseToken(`\t${fixtureToken} \n`), fixtureToken);
  assert.equal(parseToken(`https://only4u.example/other#${fixtureToken}`), null);
  assert.equal(parseToken(`${fixtureToken}\n두 번째 줄`), null);
});

test("운영자 조치 사유·처리자 길이를 검사하고 토큰을 인자로 받지 않는다", () => {
  const command = (reason: string, actor: string) => parseCommand(["suspend", "--reason", reason, "--actor", actor]);
  assert.equal(command("😀".repeat(500), "가".repeat(100))?.action, "suspend");
  assert.equal(command("가".repeat(501), "운영자"), null);
  assert.equal(command("신고 확인", "가".repeat(101)), null);
  assert.equal(command("  ", "운영자"), null);
  assert.equal(command("신고 확인", ""), null);
  assert.equal(command(`링크 #${fixtureToken}`, "운영자"), null);
  assert.equal(parseCommand(["delete", fixtureToken]), null);
  assert.equal(parseCommand(["delete", "--gift-id", giftId, "--yes", "--reason", "삭제 요청", "--actor", "운영자"])?.giftId, giftId);
  assert.equal(parseCommand(["status"])?.action, "status");
});

const routeSource = ts.transpileModule(readFileSync(new URL("./route.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

async function postUpload(usage: unknown, limit: string) {
  const calls: string[] = [];
  const logs: string[] = [];
  const modules: Record<string, unknown> = {
    "next/server": { NextResponse },
    "@/lib/auth/current-user": { getCurrentUser: () => ({ id: giftId }) },
    "@/lib/http/api": { isSameOrigin: () => true, isUuid: () => true, readJson: (request: NextRequest) => request.json().then((value) => ({ ok: true, value })) },
    "@/lib/http/rate-limit": { allowByIp: () => true },
    "@/lib/draft/limits": { PHOTO_FILE: { acceptedMimeTypes: ["image/png"], maxBytesPerFile: 100 } },
    "@/lib/upload/messages": { photoFailure },
    "@/lib/upload/paths": { PHOTO_BUCKET: "photos" },
    "../../../../scripts/ops/storage-limit.mjs": storageLimit,
    "@/lib/supabase/admin": { createAdminClient: () => ({
      rpc(name: string) {
        calls.push(name);
        if (name === "photo_storage_usage") {
          if (usage instanceof Error) throw usage;
          return usage;
        }
        return { data: [{ asset_id: giftId, original_path: "fixture" }] };
      },
      storage: { from: () => ({ createSignedUploadUrl: () => ({ data: { signedUrl: "fixture" } }) }) },
    }) },
  };
  const require = createRequire(import.meta.url);
  const exported = {} as { POST: (request: NextRequest) => Promise<Response> };
  runInNewContext(routeSource, {
    exports: exported,
    require: (name: string) => modules[name] ?? require(name),
    process: { env: { PHOTO_STORAGE_LIMIT_BYTES: limit } },
    console: { warn: (message: string) => logs.push(message), error: (message: string) => logs.push(message) },
  });
  const response = await exported.POST(new NextRequest("http://localhost/api/assets", {
    method: "POST", body: JSON.stringify({ giftId, mime: "image/png", bytes: 10 }),
  }));
  return { response, calls, logs };
}

test("사진 한도 초과는 업로드 자리를 만들기 전에 503과 재시도 없는 안내를 돌려준다", async () => {
  const blocked = await postUpload({ data: "91" }, "100");
  assert.equal(blocked.response.status, 503);
  assert.deepEqual(await blocked.response.json(), {
    code: "storage_full",
    message: "지금은 새 사진을 올릴 수 없어요. 서비스 저장 공간이 가득 찼어요. 작성한 글과 이미 올린 사진은 그대로 있어요.",
    next: "reselect", retryable: false,
  });
  assert.deepEqual(blocked.calls, ["photo_storage_usage"]);
  const fits = await postUpload({ data: 90 }, "100");
  assert.equal(fits.response.status, 201);
  assert.deepEqual(fits.calls, ["photo_storage_usage", "create_asset"]);
});

test("사용량 조회 오류는 내부 상세 없이 기록하고 업로드 진행을 허용한다", async () => {
  for (const usage of [{ error: { message: "감춰야 할 내부 오류" } }, { data: null }, new Error("감춰야 할 예외")]) {
    const result = await postUpload(usage, "1");
    assert.equal(result.response.status, 201);
    assert.deepEqual(result.calls, ["photo_storage_usage", "create_asset"]);
    assert.equal(result.logs.length, 1);
    assert.doesNotMatch(result.logs[0], /감춰야/);
  }
});
