import "server-only";
import { Pool, type PoolClient } from "pg";

declare global {
  var __hotelPool: Pool | undefined;
}

function makePool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant : indiquez l'adresse de la base de données en ligne.");
  const local = /(localhost|127\.0\.0\.1)/.test(url);
  return new Pool({
    connectionString: url,
    max: 3,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: local ? undefined : { rejectUnauthorized: false },
  });
}

export const pool = new Proxy({} as Pool, {
  get(_t, prop) {
    globalThis.__hotelPool ??= makePool();
    const target = globalThis.__hotelPool as unknown as Record<string | symbol, unknown>;
    const value = target[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(globalThis.__hotelPool) : value;
  },
});

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const res = await pool.query(text, params);
  return res.rows as T[];
}

export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => null);
    throw error;
  } finally {
    client.release();
  }
}
