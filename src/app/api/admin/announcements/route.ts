import { adminGuard, fail, ok, readJson } from "@/lib/api";
import { createAnnouncement, listAnnouncements } from "@/lib/announcements";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await adminGuard(request);
    return ok({ announcements: await listAnnouncements() });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    await adminGuard(request);
    return ok({ announcements: await createAnnouncement(await readJson(request)) }, 201);
  } catch (error) {
    return fail(error);
  }
}
