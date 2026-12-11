import { ApiError, fail, ok, publicGuard, readJson } from "@/lib/api";
import { clientKey, limited } from "@/lib/ratelimit";
import { createRequest } from "@/lib/requests";
import type { BookingInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await publicGuard();
    const body = await readJson<BookingInput>(request);
    // Champ piège : un robot le remplit, une personne ne le voit pas. On répond « ok » sans rien enregistrer.
    if (body.website && String(body.website).trim() !== "") return ok({ ok: true, ignored: true });
    const key = clientKey(request);
    const max = Number(process.env.BOOKING_RATE_LIMIT) > 0 ? Number(process.env.BOOKING_RATE_LIMIT) : 10;
    if (await limited(`req:${key}`, max, 3600)) {
      throw new ApiError("Trop de demandes depuis cet appareil. Réessayez plus tard ou contactez l'hôtel par WhatsApp.", 429);
    }
    const { request: created, whatsappUrl } = await createRequest(body, key);
    return ok({ ok: true, code: created.code, status: created.status, totalEstimate: created.totalEstimate, whatsappUrl }, 201);
  } catch (error) {
    return fail(error);
  }
}
