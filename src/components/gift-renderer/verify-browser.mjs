// 의존성 추가 없이 설치된 Chromium 브라우저로 개발 화면을 검증한다.
// next dev 실행 후: node src/components/gift-renderer/verify-browser.mjs
// RENDERER_BROWSER / RENDERER_URL 환경변수로 브라우저 실행 파일 / 서버 주소를 바꿀 수 있다.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const base = process.env.RENDERER_URL || "http://127.0.0.1:3100";
const browserPath = process.env.RENDERER_BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const profile = await mkdtemp(join(tmpdir(), "only4u-renderer-"));
const browser = spawn(browserPath, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
let socket;
let sessionId;
let sequence = 0;
const pending = new Map();
const requests = [];
const exceptions = [];
let recoverMissing = false;

async function until(fn, label) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const value = await fn();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`시간 초과: ${label}`);
}

function send(method, params = {}, target = sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP 응답 없음: ${method}`)); }, 45000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, ...(target ? { sessionId: target } : {}) }));
  });
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

const renderer = (index) => `document.querySelectorAll('section[aria-labelledby] > section[aria-labelledby]')[${index}]`;
async function click(index, label) {
  // 선물 열기 뒤에는 상자 열림 연출(약 0.4초)이 끝나야 다음 장면 버튼이 생긴다.
  const find = `Array.from(${renderer(index)}.querySelectorAll('button')).find(button => button.textContent === ${JSON.stringify(label)})`;
  await until(() => evaluate(`Boolean(${find})`), `버튼: ${label}`);
  await evaluate(`${find}.click()`);
  await delay(80);
}
async function heading(index, expected) {
  await until(() => evaluate(`${renderer(index)}.querySelector('h2').textContent === ${JSON.stringify(expected)}`), expected);
  assert.equal(await evaluate(`document.activeElement === ${renderer(index)}.querySelector('h2')`), true, "장면 제목 포커스");
}
async function key(value, code, keyCode) {
  const text = value === "Enter" ? "\r" : value;
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: value, code, windowsVirtualKeyCode: keyCode, text, unmodifiedText: text });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: value, code, windowsVirtualKeyCode: keyCode });
  await delay(80);
}
async function layout(width, height) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await delay(80);
  assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `${width}×${height}: 가로 잘림 없음`);
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('section[aria-labelledby] button')).filter(button => { const box = button.getBoundingClientRect(); return box.width < 44 || box.height < 44; }).map(button => button.textContent)"), [], "버튼 최소 44px");
}

async function screenshot(name) {
  if (!process.env.RENDERER_SCREENSHOTS) return;
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  await writeFile(join(process.env.RENDERER_SCREENSHOTS, `${name}.png`), Buffer.from(data, "base64"));
}

try {
  const port = await until(async () => {
    try { return (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]; } catch { return null; }
  }, "브라우저 시작");
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  socket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const promise = pending.get(message.id);
      if (!promise) return;
      clearTimeout(promise.timer);
      pending.delete(message.id);
      if (message.error) promise.reject(new Error(message.error.message)); else promise.resolve(message.result);
    }
    if (message.method === "Network.requestWillBeSent") requests.push(message.params.request.url);
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text);
    if (message.method === "Fetch.requestPaused") {
      const { requestId } = message.params;
      const action = recoverMissing
        ? send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "image/svg+xml" }, { name: "Cache-Control", value: "no-store" }], body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#174b3b"/></svg>').toString("base64") })
        : send("Fetch.continueRequest", { requestId });
      action.catch((error) => exceptions.push(error.message));
    }
  });
  const target = await send("Target.createTarget", { url: "about:blank" }, null);
  sessionId = (await send("Target.attachToTarget", { targetId: target.targetId, flatten: true }, null)).sessionId;
  await send("Page.enable");
  await send("Page.bringToFront");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Fetch.enable", { patterns: [{ urlPattern: "*/dev/intentionally-missing.svg" }] });
  await send("Page.navigate", { url: `${base}/dev/renderer` });
  await until(() => evaluate("document.querySelectorAll('section[aria-labelledby] > section[aria-labelledby]').length === 5"), "개발 사례 다섯 개");
  await until(() => evaluate("document.readyState === 'complete'"), "스크립트 로드 완료");
  await delay(500);
  assert.equal(await evaluate("document.querySelectorAll('img').length"), 0, "개봉 전 사진 요소 없음");
  assert.equal(requests.some((url) => url.endsWith(".svg") && !new URL(url).pathname.endsWith("/icon.svg")), false, "개봉 전 이미지 요청 없음");
  assert.equal(await evaluate("document.querySelectorAll('[aria-live=polite]').length"), 5, "렌더러별 진행 알림 한 곳");
  assert.equal(await evaluate(`${renderer(0)}.textContent.includes('미리보기: 아직 보내지 않았어요')`), true);
  assert.equal(await evaluate(`${renderer(0)}.querySelectorAll('a').length`), 0);
  assert.equal(await evaluate(`${renderer(1)}.querySelector('a').textContent`), "신고·노출 중지 요청");

  await layout(360, 800);
  await evaluate(`${renderer(0)}.scrollIntoView()`);
  await screenshot("renderer-cover-360");
  // 실제 키 입력으로 개봉/다음/힌트 공개. 마운트 시 다른 사례가 포커스를 빼앗지 않는다.
  await evaluate(`${renderer(0)}.querySelector('button').focus()`);
  await evaluate(`window.progressUpdates = []; new MutationObserver(() => window.progressUpdates.push(${renderer(0)}.querySelector('[aria-live]').textContent)).observe(${renderer(0)}.querySelector('[aria-live]'), { childList: true, characterData: true, subtree: true })`);
  await key("Enter", "Enter", 13);
  await heading(0, "사진 1/1");
  assert.deepEqual(await evaluate("window.progressUpdates"), ["전체 4장면 중 2번째 장면"], "한 번의 진행 알림");
  await until(() => evaluate(`${renderer(0)}.querySelector('img').naturalWidth > 0`), "첫 사진 로드");
  assert.equal(await evaluate(`getComputedStyle(${renderer(0)}.querySelector('img')).objectFit`), "contain");
  await evaluate(`${renderer(0)}.querySelectorAll('nav button')[1].focus()`);
  await key(" ", "Space", 32);
  await heading(0, "솔방울의 편지");
  assert.equal(await evaluate(`getComputedStyle(${renderer(0)}.querySelector('h2 + div > p:nth-child(2)')).whiteSpace`), "pre-wrap");
  await click(0, "다음");
  await heading(0, "선물 힌트");
  assert.equal(await evaluate(`${renderer(0)}.textContent.includes('초록색 종이로 감싼 상자')`), false);
  await click(0, "선물 힌트 보기");
  assert.equal(await evaluate("document.activeElement.textContent.includes('초록색 종이로 감싼 상자')"), true);
  await click(0, "이전");
  await heading(0, "솔방울의 편지");

  await click(1, "선물 열기");
  await click(1, "다음");
  await heading(1, "사진 2/6");
  assert.equal(await evaluate(`${renderer(1)}.querySelector('img').alt`), "사진 2/6");
  await layout(800, 360);
  await click(1, "다음");
  await until(() => evaluate(`${renderer(1)}.textContent.includes('사진을 불러오지 못했어요.')`), "사진 오류");
  await screenshot("renderer-photo-error");
  const missingUrl = `${base}/dev/intentionally-missing.svg`;
  const before = requests.filter((url) => url === missingUrl).length;
  await evaluate(`Array.from(${renderer(1)}.querySelectorAll('button')).find(button => button.textContent === '다시 시도').focus()`);
  await key("Enter", "Enter", 13);
  await until(() => requests.filter((url) => url === missingUrl).length > before, "동일 URL 재요청");
  await until(() => evaluate("document.activeElement.textContent === '다시 시도'"), "실패 재시도 포커스 유지");
  await click(1, "다음");
  await heading(1, "사진 4/6");
  await click(1, "이전");
  await until(() => evaluate(`${renderer(1)}.textContent.includes('사진을 불러오지 못했어요.')`), "실패 장면 다시 방문");
  await evaluate(`Array.from(${renderer(1)}.querySelectorAll('button')).find(button => button.textContent === '다시 시도').focus()`);
  recoverMissing = true;
  await key(" ", "Space", 32);
  await until(() => evaluate(`${renderer(1)}.querySelector('img').naturalWidth > 0`), "재시도 복구");
  await delay(80);
  assert.equal(await evaluate("document.activeElement.tagName"), "IMG", "복구 후 포커스 보존");
  for (let index = 0; index < 4; index++) await click(1, "다음");
  await heading(1, "솔방울의 편지");

  await click(2, "선물 열기");
  await click(2, "다음");
  assert.equal(await evaluate(`Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(${renderer(2)}.querySelector('h2 + div > p:nth-child(2)').textContent)).length`), 2000);
  await layout(360, 800);
  await screenshot("renderer-long-letter-360");
  // 720px 화면의 200% 확대에 해당하는 360 CSS px reflow + 글자 200%를 별도로 확인한다.
  await evaluate("document.documentElement.style.fontSize = '200%'");
  await layout(360, 800);
  await layout(800, 360);
  await evaluate("document.documentElement.style.fontSize = ''");
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  assert.deepEqual(await evaluate(`Array.from(${renderer(2)}.querySelectorAll('*')).filter(element => getComputedStyle(element).animationName !== 'none').map(element => element.tagName)`), [], "동작 줄이기: 모든 애니메이션 꺼짐");
  await click(3, "선물 열기");
  await click(3, "다음");
  await heading(3, "솔방울의 편지");
  assert.deepEqual(await evaluate(`Array.from(${renderer(3)}.querySelectorAll('button')).map(button => button.textContent)`), ["이전", "처음부터 다시 보기"], "힌트 없음: 편지가 마지막 장면");
  assert.equal(await evaluate(`${renderer(3)}.querySelectorAll('strong, script').length`), 0, "편지는 일반 텍스트");
  assert.equal(await evaluate(`${renderer(3)}.textContent.includes('<strong>')`), true);
  // 부모 편집 입력으로 선택된 사진을 삭제/복구해도 입력 포커스와 개봉 상태가 안정적이어야 한다.
  await click(0, "이전");
  await heading(0, "사진 1/1");
  await evaluate("document.querySelector('input[type=checkbox]').focus(); document.querySelector('input[type=checkbox]').click()");
  await delay(80);
  assert.equal(await evaluate("document.activeElement.type"), "checkbox", "편집 입력 포커스 유지");
  await evaluate("document.querySelector('input[type=checkbox]').click()");
  await delay(80);
  assert.equal(await evaluate(`${renderer(0)}.querySelector('h2').textContent`), "눈송이에게 온 크리스마스 선물", "삭제했던 사진 복원 시 자동 개봉 금지");
  await click(0, "선물 열기");
  await click(0, "다음");
  await click(0, "다음");
  await evaluate("const hintInput = document.querySelector('#preview-hint'); hintInput.focus(); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(hintInput, ''); hintInput.dispatchEvent(new Event('input', { bubbles: true }))");
  await delay(80);
  assert.equal(await evaluate("document.activeElement.id"), "preview-hint", "힌트 삭제 중 입력 포커스 유지");
  await evaluate("Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(document.querySelector('#preview-hint'), '복원된 합성 힌트'); document.querySelector('#preview-hint').dispatchEvent(new Event('input', { bubbles: true }))");
  await delay(80);
  assert.equal(await evaluate(`${renderer(0)}.querySelector('h2').textContent`), "눈송이에게 온 크리스마스 선물", "힌트 복원 시 자동 개봉 금지");
  await click(0, "선물 열기");
  await click(0, "다음");
  await evaluate("document.querySelector('input[type=checkbox]').click()");
  await delay(80);
  assert.equal(await evaluate(`${renderer(0)}.querySelector('[aria-live]').textContent`), "전체 3장면 중 2번째 장면", "사진 삭제 뒤 현재 진행 총수 반영");

  const lazy = renderer(4);
  const lazyCalls = () => evaluate("Number(document.getElementById('lazy-call-count').textContent)");
  async function selectScenario(scenario) {
    await evaluate(`(() => {
      const control = document.getElementById('lazy-scenario');
      control.focus();
      control.value = ${JSON.stringify(scenario)};
      control.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await until(async () => await lazyCalls() === 0, "시나리오 교체");
  }
  async function expectLazyCover() {
    assert.equal(await evaluate(`${lazy}.querySelector('header').textContent.endsWith('표지')`), true);
    assert.equal(await evaluate(`${lazy}.querySelector('[aria-live]').textContent`), "");
    assert.equal(await evaluate(`${lazy}.querySelector('img') === null`), true);
    assert.equal(await evaluate(`${lazy}.querySelector('footer a').getAttribute('href')`), "#report-example");
  }
  async function startDeferred() {
    await evaluate(`${lazy}.querySelector('button').focus()`);
    await key("Enter", "Enter", 13);
    await until(() => evaluate(`${lazy}.querySelector('button[aria-busy=true]:disabled')?.textContent.trim() === '여는 중…'`), "열기 대기");
  }
  async function expectAlert(message) {
    await until(() => evaluate(`${lazy}.querySelector('[role=alert]')?.textContent === ${JSON.stringify(message)}`), "표지 실패 알림");
    await expectLazyCover();
  }

  assert.equal(await lazyCalls(), 0, "마운트에서 본문 요청 없음");
  await expectLazyCover();
  await layout(360, 800);
  await evaluate(`${lazy}.querySelector('button').click(); ${lazy}.querySelector('button').click(); ${lazy}.querySelector('button').click()`);
  await until(() => evaluate(`Boolean(${lazy}.querySelector('button[aria-busy=true]:disabled'))`), "연타 뒤 대기 상태");
  await expectLazyCover();
  assert.equal(await lazyCalls(), 1);
  await heading(4, "사진 1/1");
  await click(4, "이전");
  await click(4, "선물 열기");
  await heading(4, "사진 1/1");
  assert.equal(await lazyCalls(), 1, "이미 받은 선물은 다시 요청하지 않음");

  await selectScenario("retry");
  await startDeferred();
  await expectAlert("잠시 선물을 열 수 없어요. 다시 시도해 주세요.");
  assert.equal(await lazyCalls(), 1);
  assert.equal(await evaluate(`document.activeElement === ${lazy}.querySelector('button')`), true);
  await key(" ", "Space", 32);
  await heading(4, "사진 1/1");
  assert.equal(await lazyCalls(), 2);
  await click(4, "다음");
  await heading(4, "솔방울의 편지");
  await click(4, "다음");
  await heading(4, "선물 힌트");

  await selectScenario("blocked");
  await startDeferred();
  await expectAlert("더 이상 열 수 없는 선물이에요.");
  assert.equal(await lazyCalls(), 1);
  assert.equal(await evaluate(`${lazy}.querySelector('button') === null`), true);
  assert.equal(await evaluate(`document.activeElement === ${lazy}.querySelector('[role=alert]')`), true);
  await key("Tab", "Tab", 9);
  assert.equal(await evaluate(`document.activeElement === ${lazy}.querySelector('footer a')`), true);

  await selectScenario("exception");
  await startDeferred();
  await expectAlert("선물을 열지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
  assert.equal(await lazyCalls(), 1);
  assert.equal(await evaluate(`document.activeElement === ${lazy}.querySelector('button')`), true);
  await evaluate("document.documentElement.style.zoom = '2'");
  await layout(720, 800);
  await evaluate("document.documentElement.style.zoom = ''");
  assert.equal(await evaluate(`Array.from(${lazy}.querySelectorAll('*')).every(e => getComputedStyle(e).animationName === 'none')`), true);

  await selectScenario("success");
  await startDeferred();
  await selectScenario("blocked");
  await delay(1050);
  await expectLazyCover();
  assert.equal(await lazyCalls(), 0, "언마운트된 요청은 새 표지에 반영되지 않음");
  assert.equal(await evaluate("document.activeElement.id"), "lazy-scenario");
  await startDeferred();
  await evaluate(`${lazy}.querySelector('footer a').focus()`);
  await expectAlert("더 이상 열 수 없는 선물이에요.");
  assert.equal(await lazyCalls(), 1);
  assert.equal(await evaluate(`document.activeElement === ${lazy}.querySelector('footer a')`), true, "요청 중 이동한 신고 링크 포커스 유지");
  console.log("지연 수신 확인: 성공 1회(사진 제목), 재시도 2회(실패 후 버튼, 성공 후 제목), 열 수 없음 1회(알림 뒤 신고 링크), 예외 1회(다시 시도 버튼)");
  assert.equal(requests.some((url) => /^https?:/.test(url) && !url.startsWith(base)), false, "외부 리소스 요청 없음");
  assert.deepEqual(exceptions, [], "브라우저 런타임 오류 없음");
  console.log(`통과: ${version.Browser} — 장면·키보드·포커스·재시도·긴 편지·360px·가로 화면·200% 글자 확대·동작 줄이기`);
} catch (error) {
  console.error(await evaluate("JSON.stringify({ activeTag: document.activeElement?.tagName, ready: document.readyState, focused: document.hasFocus() })").catch(() => "브라우저 상태 확인 실패"));
  throw error;
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    await send("Browser.close", {}, null).catch(() => {});
    socket.close();
  } else browser.kill();
  // 브라우저 프로필은 OS 임시 디렉터리에 남긴다. 다른 프로세스의 파일을 재귀 삭제하지 않는다.
}
