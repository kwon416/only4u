// 외부 감시가 부르는 상태 점검. 항목 이름만 알려 주고 오류 원문·개수·개인 내용은 돌려주지 않는다.
// 항목 이름은 docs/runbook.md의 절과 짝을 이룬다.
export type HealthCheck = { name: string; run: () => Promise<boolean> };

const CHECK_TIMEOUT_MS = 8_000;

async function passes(check: HealthCheck, timeoutMs: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  try {
    return await Promise.race([check.run(), timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** 실패한 항목 이름을 돌려준다. 예외와 시간 초과도 실패다. */
export async function failedChecks(checks: HealthCheck[], timeoutMs = CHECK_TIMEOUT_MS): Promise<string[]> {
  const results = await Promise.all(checks.map((check) => passes(check, timeoutMs)));
  return checks.filter((_, i) => !results[i]).map((check) => check.name);
}

/** 새 사진 업로드가 막히기 전에 알 수 있도록 한도의 90%부터 알린다. */
export const hasStorageRoom = (usedBytes: number, limitBytes: number) => usedBytes < limitBytes * 0.9;

/** upkeep_status() 결과가 모두 0이어야 정상이다. 모양이 다르면 실패로 본다. */
export function isUpkeepClean(data: unknown): boolean {
  const row = Array.isArray(data) ? data[0] : null;
  return row?.overdue_gifts === 0 && row?.exhausted_deletes === 0;
}
