import { adminGuard, fail, ok, parseId, readJson } from "@/lib/api";
import { deleteRoom, getRoom, updateRoom } from "@/lib/rooms";
import type { RoomInput } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    return ok({ room: await getRoom(parseId((await ctx.params).id)) });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    return ok({ room: await updateRoom(parseId((await ctx.params).id), await readJson<RoomInput>(request)) });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    await adminGuard(request);
    return ok(await deleteRoom(parseId((await ctx.params).id)));
  } catch (error) {
    return fail(error);
  }
}
