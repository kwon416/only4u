import { test } from "node:test";
import assert from "node:assert/strict";
import { createToastStore } from "./store.ts";

test("알림을 띄우고 정한 시간이 지나면 사라진다", () => {
  const timers: (() => void)[] = [];
  const store = createToastStore((fn) => { timers.push(fn); return timers.length; });
  store.show("카드를 삭제했어요.");
  assert.deepEqual(store.get().map((t) => t.message), ["카드를 삭제했어요."]);
  timers[0]();
  assert.deepEqual(store.get(), []);
});

test("같은 알림을 연달아 띄워도 하나만 보이고, 최대 3개까지", () => {
  const store = createToastStore(() => 0);
  store.show("a"); store.show("a"); store.show("b"); store.show("c"); store.show("d");
  assert.deepEqual(store.get().map((t) => t.message), ["b", "c", "d"]);
});

test("구독자에게 바뀐 것을 알린다", () => {
  const store = createToastStore(() => 0);
  let calls = 0;
  const off = store.subscribe(() => calls++);
  store.show("x");
  off();
  store.show("y");
  assert.equal(calls, 1);
});
