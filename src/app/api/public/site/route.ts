import { fail, ok, publicGuard } from "@/lib/api";
import { activeAnnouncements } from "@/lib/announcements";
import { publicRooms } from "@/lib/requests";
import { listRoomTypes } from "@/lib/rooms";
import { getSettings, publicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await publicGuard();
    const [settings, rooms, types, announcements] = await Promise.all([getSettings(), publicRooms(), listRoomTypes(), activeAnnouncements()]);
    return ok({ settings: publicSettings(settings), rooms, types: types.filter((t) => t.roomCount > 0), announcements });
  } catch (error) {
    return fail(error);
  }
}
