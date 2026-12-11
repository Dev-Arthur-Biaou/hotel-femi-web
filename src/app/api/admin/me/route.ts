import { adminGuard, fail, ok } from "@/lib/api";
import { countNewRequests } from "@/lib/requests";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await adminGuard();
    return ok({ user, newRequests: await countNewRequests() });
  } catch (error) {
    return fail(error);
  }
}
