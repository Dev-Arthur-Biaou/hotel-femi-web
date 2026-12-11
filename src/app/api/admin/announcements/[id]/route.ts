import { adminGuard, fail, ok, parseId, readJson } from "@/lib/api";
import { deleteAnnouncement, updateAnnouncement } from "@/lib/announcements";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    return ok({ announcements: await updateAnnouncement(parseId((await ctx.params).id), await readJson(request)) });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    return ok({ announcements: await deleteAnnouncement(parseId((await ctx.params).id)) });
  } catch (error) {
    return fail(error);
  }
}
