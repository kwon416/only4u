import { test } from "node:test";
import assert from "node:assert/strict";
import { AutosaveController, type AutosaveState, type SaveResult } from "./autosave.ts";

// 타이머를 손으로 돌리는 테스트 도구
function setup(responder: (doc: string, revision: number) => Promise<SaveResult>) {
  const timers: Array<{ fn: () => void; ms: number; id: number }> = [];
  let nextId = 1;
  const states: AutosaveState[] = [];
  const sent: Array<{ doc: string; revision: number }> = [];
  const c = new AutosaveController<string>({
    revision: 1,
    delayMs: 800,
    send: (doc, revision) => {
      sent.push({ doc, revision });
      return responder(doc, revision);
    },
    onState: (s) => states.push(s),
    setTimer: (fn, ms) => {
      const id = nextId++;
      timers.push({ fn, ms, id });
      return id;
    },
    clearTimer: (h) => {
      const i = timers.findIndex((t) => t.id === h);
      if (i >= 0) timers.splice(i, 1);
    },
  });
  const tick = async () => {
    const t = timers.shift();
    t?.fn();
    await new Promise((r) => setImmediate(r));
  };
  return { c, timers, states, sent, tick };
}

const ok = (revision: number): SaveResult => ({ ok: true, revision });

test("입력 후 지연 저장, 성공하면 저장됨과 새 revision", async () => {
  const { c, sent, tick, timers } = setup(async (_d, r) => ok(r + 1));
  c.update("a");
  assert.equal(c.getState().status, "pending");
  assert.equal(timers[0].ms, 800);
  c.update("ab");
  assert.equal(timers.length, 1, "새 입력은 타이머를 다시 건다");
  await tick();
  assert.deepEqual(sent, [{ doc: "ab", revision: 1 }]);
  assert.equal(c.getState().status, "saved");
  assert.equal(c.getState().revision, 2);
  assert.equal(c.hasUnsavedChanges(), false);
});

test("저장 중에 바뀐 내용은 끝난 뒤 이어서 저장하고, 그 전에는 저장됨을 표시하지 않는다", async () => {
  let release!: () => void;
  const { c, sent, tick, states } = setup((_d, r) => new Promise((res) => (release = () => res(ok(r + 1)))));
  c.update("a");
  await tick();
  assert.equal(c.getState().status, "saving");
  c.update("abc");
  assert.equal(c.getState().status, "saving");
  release();
  await new Promise((r) => setImmediate(r));
  assert.equal(c.getState().status, "pending");
  assert.ok(!states.some((s) => s.status === "saved"), "뒤 내용이 남아 있는데 저장됨을 보이지 않는다");
  await tick();
  release();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(sent.map((s) => [s.doc, s.revision]), [["a", 1], ["abc", 2]]);
  assert.equal(c.getState().status, "saved");
});

test("네트워크 실패면 저장 실패로 두고 자동 반복하지 않으며, 다시 시도로 보낸다", async () => {
  let fail = true;
  const { c, sent, tick, timers } = setup(async (_d, r) => (fail ? Promise.reject(new Error("offline")) : ok(r + 1)));
  c.update("a");
  await tick();
  assert.equal(c.getState().status, "error");
  assert.equal(c.hasUnsavedChanges(), true);
  assert.equal(timers.length, 0, "실패 후 자동 반복 없음");
  fail = false;
  c.retry();
  await tick();
  assert.equal(c.getState().status, "saved");
  assert.equal(sent.length, 2);
});

test("충돌이면 자동 저장을 멈추고, 서버 버전을 불러오면 그 revision부터 다시 저장한다", async () => {
  let conflict = true;
  const { c, sent, tick, timers } = setup(async (_d, r) =>
    conflict ? { ok: false, kind: "conflict", message: "충돌" } : ok(r + 1),
  );
  c.update("a");
  await tick();
  assert.equal(c.getState().status, "conflict");
  c.update("ab");
  assert.equal(c.getState().status, "conflict");
  assert.equal(timers.length, 0, "충돌 중에는 보내지 않는다");
  conflict = false;
  c.reset(7);
  assert.equal(c.getState().status, "saved");
  c.update("server+edit");
  await tick();
  assert.deepEqual(sent.at(-1), { doc: "server+edit", revision: 7 });
  assert.equal(c.getState().revision, 8);
});

test("해제 후 다시 붙으면(resume) 저장이 다시 동작한다 — 저장되지 않았는데 저장됨으로 남지 않는다", async () => {
  const { c, sent, tick } = setup(async (_d, r) => ok(r + 1));
  c.dispose();
  c.resume();
  c.update("a");
  assert.equal(c.getState().status, "pending");
  await tick();
  assert.equal(sent.length, 1);
  assert.equal(c.getState().status, "saved");
});

test("해제된 동안 들어온 변경은 표시를 바꾸지 않고, 다시 붙으면 저장을 예약한다", async () => {
  const { c, sent, tick } = setup(async (_d, r) => ok(r + 1));
  c.update("a");
  c.dispose();
  assert.equal(c.hasUnsavedChanges(), true);
  c.resume();
  await tick();
  assert.equal(sent.length, 1);
  assert.equal(c.getState().status, "saved");
});

test("해제된 상태에서 들어온 변경도 버리지 않고 다시 붙으면 저장한다", async () => {
  const { c, sent, tick } = setup(async (_d, r) => ok(r + 1));
  c.dispose();
  c.update("while-detached");
  assert.equal(c.getState().status, "pending");
  c.resume();
  await tick();
  assert.deepEqual(sent, [{ doc: "while-detached", revision: 1 }]);
  assert.equal(c.getState().status, "saved");
});

test("flush는 대기 중인 저장을 바로 보내고 결과를 알려 준다", async () => {
  const { c, sent } = setup(async (_d, r) => ok(r + 1));
  c.update("a");
  assert.equal(await c.flush(), true);
  assert.equal(sent.length, 1);
  assert.equal(await c.flush(), true, "바뀐 것이 없으면 그대로 true");
  assert.equal(sent.length, 1);
});

test("flush 실패면 false, 삭제된 선물(gone)은 더 보내지 않는다", async () => {
  const { c, sent } = setup(async () => ({ ok: false, kind: "gone", message: "없음" }));
  c.update("a");
  assert.equal(await c.flush(), false);
  assert.equal(c.getState().status, "gone");
  c.update("b");
  assert.equal(await c.flush(), false);
  assert.equal(sent.length, 1);
});
