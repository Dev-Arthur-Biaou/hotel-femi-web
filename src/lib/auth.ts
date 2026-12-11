import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { q } from "@/lib/db";

export type AdminUser = { id: number; email: string; name: string };

const COOKIE = "hf_admin";
const MAX_AGE_S = 7 * 24 * 3600;

const sha = (value: string) => createHash("sha256").update(value).digest("hex");

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  await q("INSERT INTO admin_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '7 days')", [sha(token), userId]);
  await q("DELETE FROM admin_sessions WHERE expires_at < now()");
  const jar = await cookies();
  // Cookie « Secure » dès que la connexion est en HTTPS (toujours le cas sur Vercel) ; permet aussi les essais locaux en HTTP.
  const secure = (await headers()).get("x-forwarded-proto") === "https";
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: MAX_AGE_S,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await q("DELETE FROM admin_sessions WHERE token_hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}

export async function getAdmin(): Promise<AdminUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await q<AdminUser>(
    `SELECT u.id, u.email, u.name FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha(token)],
  );
  return rows[0] ?? null;
}
