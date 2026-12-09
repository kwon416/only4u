const DEFAULT_LIMIT_BYTES = 900_000_000;

/** @param {string | undefined} configured */
export function storageLimitBytes(configured) {
  const text = configured?.trim();
  const value = text && /^\d+$/.test(text) ? Number(text) : NaN;
  return Number.isSafeInteger(value) && value > 0 ? value : DEFAULT_LIMIT_BYTES;
}

/** @param {unknown} value */
export function parseUsageBytes(value) {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  if (typeof value === "string" && /^\d{1,19}$/.test(value)) return BigInt(value);
  return null;
}
