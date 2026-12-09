import { parseArgs } from "node:util";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const UUID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const ACTIONS = new Set(["suspend", "unsuspend", "delete"]);
const SECRET_IN_TEXT = /(?:^|[^A-Za-z0-9_-])[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])|\bsb_secret_[A-Za-z0-9_-]+|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/;

/** @param {string} raw */
export function parseToken(raw) {
  const value = raw.trim();
  if (TOKEN.test(value)) return value;
  if (/[\r\n\t]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (url.pathname !== "/g" && url.pathname !== "/g/") return null;
    const token = url.hash.slice(1);
    return TOKEN.test(token) ? token : null;
  } catch {
    return null;
  }
}

/** @param {string | undefined} value @param {number} max */
function auditText(value, max) {
  const text = value?.trim();
  if (!text || [...text].length > max || /\p{Cc}/u.test(text) || SECRET_IN_TEXT.test(text)) return null;
  return text;
}

/** @param {string[]} args */
export function parseCommand(args) {
  const [action, ...options] = args;
  if (action === "status" && !options.length) return { action };
  if (!ACTIONS.has(action)) return null;
  try {
    const { values, tokens } = parseArgs({
      args: options,
      options: {
        reason: { type: "string" },
        actor: { type: "string" },
        "gift-id": { type: "string" },
        yes: { type: "boolean" },
      },
      tokens: true,
    });
    const names = tokens.filter((token) => token.kind === "option").map((token) => token.name);
    if (new Set(names).size !== names.length) return null;
    const reason = auditText(values.reason, 500);
    const actor = auditText(values.actor, 100);
    const giftId = values["gift-id"];
    if (!reason || !actor || (giftId !== undefined && !UUID.test(giftId))) return null;
    return { action, reason, actor, giftId: giftId?.toLowerCase(), yes: values.yes === true };
  } catch {
    return null;
  }
}
