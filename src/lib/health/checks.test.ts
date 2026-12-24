import assert from "node:assert/strict";
import { test } from "node:test";
import { failedChecks, hasStorageRoom, isUpkeepClean } from "./checks.ts";

test("모두 정상이면 실패 항목이 없다", async () => {
  assert.deepEqual(await failedChecks([{ name: "a", run: async () => true }]), []);
});

test("실패·예외·시간 초과를 항목별로 알린다", async () => {
  const failed = await failedChecks(
    [
      { name: "ok", run: async () => true },
      { name: "false", run: async () => false },
      { name: "throws", run: async () => { throw new Error("비밀"); } },
      { name: "sync-throws", run: () => { throw new Error("비밀"); } },
      { name: "hangs", run: () => new Promise(() => {}) },
    ],
    20,
  );
  assert.deepEqual(failed, ["false", "throws", "sync-throws", "hangs"]);
});

test("저장 공간은 한도의 90%부터 부족으로 본다", () => {
  assert.equal(hasStorageRoom(0, 1000), true);
  assert.equal(hasStorageRoom(899, 1000), true);
  assert.equal(hasStorageRoom(900, 1000), false);
});

test("정리 현황은 두 값이 모두 0일 때만 정상이다", () => {
  assert.equal(isUpkeepClean([{ overdue_gifts: 0, exhausted_deletes: 0 }]), true);
  assert.equal(isUpkeepClean([{ overdue_gifts: 1, exhausted_deletes: 0 }]), false);
  assert.equal(isUpkeepClean([{ overdue_gifts: 0, exhausted_deletes: 1 }]), false);
  for (const odd of [null, [], [{}], "0"]) assert.equal(isUpkeepClean(odd), false);
});
