import { ApiError, fail, ok, publicGuard, readJson } from "@/lib/api";
import { createSession, verifyPassword } from "@/lib/auth";
import { q } from "@/lib/db";
import { clientKey, limited } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await publicGuard();
    const body = await readJson<{ email?: string; password?: string }>(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (await limited(`login:${email}:${clientKey(request)}`, 8, 900)) {
      throw new ApiError("Trop d'essais. Patientez 15 minutes avant de réessayer.", 429);
    }
    const rows = await q<{ id: number; email: string; name: string; password_hash: string }>("SELECT * FROM admin_users WHERE email = $1", [email]);
    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) throw new ApiError("E-mail ou mot de passe incorrect.", 401);
    await createSession(user.id);
    return ok({ user: { id: user.id, email: user.email, name: user.name } });
  } catch (error) {
    return fail(error);
  }
}
