import { adminGuard, fail, ok, parseId, readJson } from "@/lib/api";
import { setRequestStatus } from "@/lib/requests";
import type { RequestStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    const body = await readJson<{ status?: RequestStatus; note?: string }>(request);
    return ok({ request: await setRequestStatus(parseId((await ctx.params).id), body.status as RequestStatus, String(body.note ?? "")) });
  } catch (error) {
    return fail(error);
  }
}
