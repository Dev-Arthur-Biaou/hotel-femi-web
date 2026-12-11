import { adminGuard, fail, ok, readJson } from "@/lib/api";
import { createRoomType, listRoomTypes } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await adminGuard(request);
    return ok({ types: await listRoomTypes() });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    await adminGuard(request);
    return ok({ types: await createRoomType(await readJson(request)) }, 201);
  } catch (error) {
    return fail(error);
  }
}
