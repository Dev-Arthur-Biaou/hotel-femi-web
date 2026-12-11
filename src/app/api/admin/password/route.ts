import { ApiError, adminGuard, fail, ok, readJson } from "@/lib/api";
import { verifyPassword } from "@/lib/auth";
import { hashPassword } from "@/lib/bootstrap";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const admin = await adminGuard(request);
    const body = await readJson<{ current?: string; next?: string }>(request);
    const next = String(body.next ?? "");
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
      throw new ApiError("Le nouveau mot de passe doit avoir au moins 8 caractères, avec une lettre et un chiffre.");
    }
    const rows = await q<{ password_hash: string }>("SELECT password_hash FROM admin_users WHERE id = $1", [admin.id]);
    if (!rows[0] || !verifyPassword(String(body.current ?? ""), rows[0].password_hash)) throw new ApiError("Mot de passe actuel incorrect.", 400);
    await q("UPDATE admin_users SET password_hash = $1 WHERE id = $2", [hashPassword(next), admin.id]);
    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
