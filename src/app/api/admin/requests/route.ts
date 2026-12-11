import { adminGuard, fail, ok } from "@/lib/api";
import { countNewRequests, listRequests } from "@/lib/requests";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await adminGuard(request);
    const status = new URL(request.url).searchParams.get("status") ?? undefined;
    return ok({ requests: await listRequests(status || undefined), newCount: await countNewRequests() });
  } catch (error) {
    return fail(error);
  }
}
