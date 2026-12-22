const DAY_MS = 24 * 60 * 60 * 1000;

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
});

// 마지막으로 받은 서버 시각에 경과 시간(기기의 절대 시각과 무관)을 더한다.
// 보관 기간은 DB retention_interval과 같아야 한다.
export function estimatePublishExpiry(serverNow: number, elapsedMs: number, isAnonymous: boolean): string {
  return new Date(serverNow + Math.max(0, elapsedMs) + (isAnonymous ? 7 : 30) * DAY_MS).toISOString();
}

export function publishExpiryNotice(existing: string | null, confirmed: string | null, estimated: string | null) {
  const actual = confirmed ?? existing;
  const expiry = actual ?? estimated;
  return { date: expiry === null ? null : dateFormat.format(new Date(expiry)), exact: actual !== null };
}
