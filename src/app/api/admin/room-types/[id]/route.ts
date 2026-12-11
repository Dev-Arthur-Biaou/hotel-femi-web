import { adminGuard, fail, ok, parseId, readJson } from "@/lib/api";
import { deleteRoomType, updateRoomType } from "@/lib/rooms";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    return ok({ types: await updateRoomType(parseId((await ctx.params).id), await readJson(request)) });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    return ok({ types: await deleteRoomType(parseId((await ctx.params).id)) });
  } catch (error) {
    return fail(error);
  }
}
