import { fail, ok, publicGuard } from "@/lib/api";
import { buildSlot, estimateTotal, roomAvailability } from "@/lib/rooms";
import { getSettings } from "@/lib/settings";
import { hotelNowMinutes } from "@/lib/time";

export const dynamic = "force-dynamic";

/** ?unit=heure&units=2&arrivalDate=…&arrivalTime=…&departureDate=…&departureTime=… → chambres libres sur ce créneau */
export async function GET(request: Request) {
  try {
    await publicGuard();
    const p = new URL(request.url).searchParams;
    const settings = await getSettings();
    const slot = buildSlot(
      {
        unit: p.get("unit"),
        units: p.get("units"),
        arrivalDate: p.get("arrivalDate"),
        arrivalTime: p.get("arrivalTime"),
        departureDate: p.get("departureDate"),
        departureTime: p.get("departureTime"),
      },
      settings.halfDayHours,
    );
    const past = slot.startMin < hotelNowMinutes() - 15;
    const rooms = past ? [] : await roomAvailability(slot, { onlineOnly: true });
    return ok({
      slot: { unit: slot.unit, units: slot.units, arrivalDate: slot.arrivalDate, arrivalTime: slot.arrivalTime, departureDate: slot.departureDate, departureTime: slot.departureTime },
      past,
      rooms: rooms.map((r) => ({
        id: r.id,
        label: r.label,
        typeName: r.typeName,
        capacity: r.capacity,
        hasAc: r.hasAc,
        hasFan: r.hasFan,
        hasTv: r.hasTv,
        description: r.description,
        hasPhoto: r.hasPhoto,
        photoVersion: r.photoVersion,
        available: r.available,
        rate: r.rates[slot.unit],
        total: estimateTotal([r], slot.unit, slot.units),
      })),
    });
  } catch (error) {
    return fail(error);
  }
}
