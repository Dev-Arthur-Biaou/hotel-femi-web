import "server-only";
import { createHash } from "node:crypto";
import { q } from "@/lib/db";

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ip = forwarded || request.headers.get("x-real-ip") || "inconnu";
  return createHash("sha256").update(ip).digest("hex").slice(0, 24);
}

/** Retourne true si la limite est dépassée. Fenêtre fixe de `windowS` secondes. */
export async function limited(key: string, max: number, windowS: number): Promise<boolean> {
  const window = Math.floor(Date.now() / 1000 / windowS);
  const rows = await q<{ count: number }>(
    `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, $2, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
     RETURNING count`,
    [key, window],
  );
  if (Math.random() < 0.02) await q("DELETE FROM rate_limits WHERE window_start < $1", [window - 200]).catch(() => null);
  return rows[0].count > max;
}
