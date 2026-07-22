import { timingSafeEqual } from "node:crypto";

function equal(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function authorize(headers) {
  const username = process.env.PROJECTORY_USERNAME || "";
  const password = process.env.PROJECTORY_PASSWORD || "";
  const protectionRequired = Boolean(process.env.GITHUB_TOKEN || username || password);
  if (!protectionRequired) return { ok: true };
  if (!username || !password) {
    return { ok: false, status: 503, message: "Set PROJECTORY_USERNAME and PROJECTORY_PASSWORD when private access is enabled." };
  }

  const header = headers.get("authorization") || "";
  if (!header.startsWith("Basic ")) return { ok: false, status: 401, message: "Authentication required." };

  try {
    const credentials = Buffer.from(header.slice(6), "base64").toString("utf8");
    const separator = credentials.indexOf(":");
    const suppliedUser = separator < 0 ? credentials : credentials.slice(0, separator);
    const suppliedPassword = separator < 0 ? "" : credentials.slice(separator + 1);
    if (equal(suppliedUser, username) && equal(suppliedPassword, password)) return { ok: true };
  } catch {}

  return { ok: false, status: 401, message: "Authentication required." };
}

export function authHeaders(status) {
  return status === 401 ? { "WWW-Authenticate": 'Basic realm="Projectory", charset="UTF-8"' } : {};
}
