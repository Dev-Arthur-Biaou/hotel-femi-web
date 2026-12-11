import { adminGuard, fail, ok, readJson } from "@/lib/api";
import { createRooms, listRooms } from "@/lib/rooms";
import type { RoomInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await adminGuard(request);
    return ok({ rooms: await listRooms({ includeInactive: new URL(request.url).searchParams.get("all") === "1" }) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    await adminGuard(request);
    return ok({ rooms: await createRooms(await readJson<RoomInput>(request)) }, 201);
  } catch (error) {
    return fail(error);
  }
}
