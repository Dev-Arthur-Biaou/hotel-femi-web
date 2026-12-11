import { fail, ok, publicGuard } from "@/lib/api";
import { destroySession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await publicGuard();
    await destroySession();
    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
