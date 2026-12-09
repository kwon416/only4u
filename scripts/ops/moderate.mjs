import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { createClient } from "@supabase/supabase-js";
import { parseCommand, parseToken } from "./moderation-input.mjs";
import { parseUsageBytes, storageLimitBytes } from "./storage-limit.mjs";

const STATES = new Set(["active", "suspended", "deleted"]);
const NEXT = { suspend: "suspended", unsuspend: "active", delete: "deleted" };
const ID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const UNCHANGED = "선물을 찾을 수 없거나 상태가 이미 같아요.";
const fail = (message, code = 1) => { console.error(message); return code; };

async function showStatus(db) {
  const now = Date.now();
  const [usage, active, audit] = await Promise.all([
    db.rpc("photo_storage_usage"),
    db.from("gifts").select("id", { count: "exact", head: true })
      .eq("status", "active").gt("draft_expires_at", new Date(now).toISOString()),
    db.from("moderation_log").select("id", { count: "exact", head: true })
      .gte("created_at", new Date(now - 7 * 86_400_000).toISOString()),
  ]);
  const bytes = parseUsageBytes(usage.data);
  if (usage.error || bytes === null || active.error || active.count === null || audit.error || audit.count === null) {
    return fail("운영 현황을 조회하지 못했어요.");
  }
  const limit = storageLimitBytes(process.env.PHOTO_STORAGE_LIMIT_BYTES);
  const percent = Number(bytes) / limit * 100;
  console.log(`사진 저장 추정 사용량: ${(Number(bytes) / 1_000_000).toFixed(2)} MB / ${limit / 1_000_000} MB (${percent.toFixed(1)}%)`);
  console.log(`활성 선물: ${active.count}건`);
  console.log(`최근 7일 운영 조치: ${audit.count}건`);
  if (bytes * 5n > BigInt(limit) * 4n) console.log("경고: 설정한 사진 저장 한도의 80%를 넘었어요.");
  return 0;
}

async function findTarget(db, giftId, readLine) {
  if (giftId) {
    const result = await db.from("gifts").select("id,status").eq("id", giftId).maybeSingle();
    return { error: result.error, row: result.data && { gift_id: result.data.id, status: result.data.status } };
  }
  console.log("신고로 받은 공유 링크 또는 토큰을 한 줄로 입력하세요.");
  const token = parseToken(await readLine());
  if (!token) return null;
  const result = await db.rpc("operator_find_gift", { p_token: token }).maybeSingle();
  return { error: result.error, row: result.data };
}

async function changeState(db, command, readLine) {
  const target = await findTarget(db, command.giftId, readLine);
  if (!target) return fail("공유 링크 또는 토큰 형식이 맞지 않아요.", 2);
  if (target.error) return fail("대상 선물을 조회하지 못했어요.");
  const row = target.row;
  if (!row || !ID.test(row.gift_id) || !STATES.has(row.status)) return fail(UNCHANGED);

  const id = row.gift_id;
  const shortId = id.slice(0, 8);
  const after = NEXT[command.action];
  console.log(`대상 ${shortId} · 현재 ${row.status} · 동작 ${command.action}`);
  if (row.status === after || row.status === "deleted") return fail(UNCHANGED);
  if (!command.yes) {
    console.log("진행하려면 y를 입력하세요.");
    if ((await readLine()).trim().toLowerCase() !== "y") return fail("조치를 취소했어요.");
  }

  // 기존 명령은 void를 반환한다. 이번 명령 전의 감사 기록 번호를 먼저 확인한다.
  const beforeLog = await db.from("moderation_log").select("id").eq("gift_id", id)
    .order("id", { ascending: false }).limit(1).maybeSingle();
  if (beforeLog.error) return fail("감사 기록을 확인하지 못해 조치를 실행하지 않았어요.");
  const { error } = await db.rpc("moderate_gift", {
    p_gift_id: id, p_action: command.action, p_reason: command.reason, p_actor: command.actor,
  });
  if (error?.code === "O4404") return fail(UNCHANGED);
  if (error) return fail("운영 조치를 완료하지 못했어요.");

  let stamp;
  try {
    const audit = await db.from("moderation_log").select("created_at").eq("gift_id", id)
      .eq("action", command.action).gt("id", beforeLog.data?.id ?? 0).limit(2);
    if (!audit.error && audit.data?.length === 1 && typeof audit.data[0].created_at === "string") {
      const time = Date.parse(audit.data[0].created_at);
      if (Number.isFinite(time)) stamp = new Date(time).toISOString();
    }
  } catch {
    // 상태 변경은 이미 성공했다. 재시도를 유도하거나 오류 상세를 노출하지 않는다.
  }
  console.log(`선물 ${shortId} · ${row.status} → ${after}${stamp ? ` · 감사 기록 ${stamp}` : ""}`);
  if (!stamp) return fail("조치는 적용됐어요. 감사 기록 시각은 대시보드에서 확인해 주세요.");
  return 0;
}

async function main() {
  const command = parseCommand(process.argv.slice(2));
  if (!command) return fail("사용법: moderate.mjs status 또는 suspend|unsuspend|delete --reason <사유 1~500자> --actor <처리자 1~100자> [--gift-id UUID] [--yes]", 2);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) return fail("NEXT_PUBLIC_SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY(또는 SUPABASE_SECRET_KEY)를 설정해 주세요.", 2);
  if (command.reason?.includes(key) || command.actor?.includes(key)) return fail("사유·처리자에는 키를 넣을 수 없어요.", 2);
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  if (command.action === "status") return showStatus(db);

  if (command.giftId && command.yes) return changeState(db, command, async () => "");
  // TTY의 문자 반향은 버린다. 프롬프트만 별도로 출력한다. 파이프에서는 줄만 읽는다.
  const reader = createInterface({
    input: process.stdin, crlfDelay: Infinity, terminal: Boolean(process.stdin.isTTY),
    output: new Writable({ write(_chunk, _encoding, done) { done(); } }),
  });
  const lines = reader[Symbol.asyncIterator]();
  try {
    return await changeState(db, command, async () => (await lines.next()).value ?? "");
  } finally {
    reader.close();
  }
}

try {
  process.exitCode = await main();
} catch {
  process.exitCode = fail("운영자 명령을 실행하지 못했어요. 환경 설정과 서비스 연결을 확인해 주세요.");
}
