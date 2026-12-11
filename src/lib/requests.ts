import "server-only";
import { ApiError, intIn, optionalString, requiredString } from "@/lib/api";
import { q, tx } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { buildSlot, estimateTotal, listRooms, roomAvailability, roomDisplay, type Slot } from "@/lib/rooms";
import { getSettings, whatsappNumber } from "@/lib/settings";
import { hotelNowMinutes } from "@/lib/time";
import type { BookingInput, RequestDTO, RequestStatus } from "@/lib/types";
import { unitText, unitTitle, type StayUnit } from "@/lib/units";

type Row = Record<string, unknown>;
const STATUSES: RequestStatus[] = ["nouvelle", "confirmee", "refusee", "annulee"];

function dto(r: Row, rooms: RequestDTO["rooms"]): RequestDTO {
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));
  return {
    id: Number(r.id),
    code: String(r.code),
    status: String(r.status) as RequestStatus,
    unit: String(r.unit) as StayUnit,
    units: Number(r.units),
    arrivalDate: iso(r.arrival_date),
    arrivalTime: String(r.arrival_time),
    departureDate: iso(r.departure_date),
    departureTime: String(r.departure_time),
    guestName: String(r.guest_name),
    phone: String(r.phone),
    email: String(r.email),
    guests: Number(r.guests),
    notes: String(r.notes),
    paymentChoice: String(r.payment_choice) === "en_ligne" ? "en_ligne" : "sur_place",
    totalEstimate: r.total_estimate == null ? null : Number(r.total_estimate),
    handledNote: String(r.handled_note),
    handledAt: r.handled_at ? new Date(String(r.handled_at)).toISOString() : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
    notified: Boolean(r.notified),
    rooms,
  };
}

async function withRooms(rows: Row[]): Promise<RequestDTO[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => Number(r.id));
  const rr = await q<Row>(
    `SELECT rr.request_id, rr.rate, r.id, r.label, t.name AS type_name
     FROM request_rooms rr JOIN rooms r ON r.id = rr.room_id LEFT JOIN room_types t ON t.id = r.type_id
     WHERE rr.request_id = ANY($1::int[]) ORDER BY r.label`,
    [ids],
  );
  return rows.map((r) =>
    dto(
      r,
      rr
        .filter((x) => Number(x.request_id) === Number(r.id))
        .map((x) => ({ id: Number(x.id), label: String(x.label), typeName: x.type_name ? String(x.type_name) : "", rate: x.rate == null ? null : Number(x.rate) })),
    ),
  );
}

export async function listRequests(status?: string): Promise<RequestDTO[]> {
  const rows = status && STATUSES.includes(status as RequestStatus)
    ? await q<Row>("SELECT * FROM booking_requests WHERE status = $1 ORDER BY created_at DESC LIMIT 300", [status])
    : await q<Row>("SELECT * FROM booking_requests ORDER BY created_at DESC LIMIT 300");
  return withRooms(rows);
}

export async function countNewRequests(): Promise<number> {
  const r = await q<{ n: number }>("SELECT count(*)::int AS n FROM booking_requests WHERE status = 'nouvelle'");
  return r[0].n;
}

function cleanPhone(v: unknown): string {
  const raw = String(v ?? "").trim();
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.replace(/\D/g, "").length < 8 || digits.length > 20) throw new ApiError("Numéro de téléphone invalide (exemple : 01 90 82 59 33).");
  return raw.slice(0, 30);
}

const frDay = (iso: string) => iso.split("-").reverse().join("/");

export async function createRequest(input: BookingInput, ipHash: string): Promise<{ request: RequestDTO; whatsappUrl: string }> {
  const settings = await getSettings();
  if (!settings.bookingOpen) {
    throw new ApiError(settings.closedMessage || "Les réservations en ligne sont momentanément fermées. Contactez-nous par WhatsApp.", 403);
  }
  const unit = String(input.unit ?? "nuit") as StayUnit;
  const allowed: Record<StayUnit, boolean> = {
    nuit: settings.allowNuit,
    jour24: settings.allowJour24,
    demi_journee: settings.allowDemiJournee,
    heure: settings.allowHeure,
  };
  if (!(unit in allowed) || !allowed[unit]) throw new ApiError("Cette formule n'est pas proposée en ligne.");

  const slot: Slot = buildSlot({ ...input, unit }, settings.halfDayHours);
  const now = hotelNowMinutes();
  if (slot.startMin < now - 15) throw new ApiError("L'heure d'arrivée est déjà passée. Choisissez un autre créneau.");
  if (slot.startMin > now + 365 * 1440) throw new ApiError("Date trop lointaine (maximum un an à l'avance).");

  const name = requiredString(input.guestName, "nom", 80);
  if (name.length < 2) throw new ApiError("Indiquez votre nom.");
  const phone = cleanPhone(input.phone);
  const email = optionalString(input.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError("Adresse e-mail invalide.");
  const guests = intIn(input.guests ?? 1, "nombre de personnes", { min: 1, max: 20 });
  const notes = optionalString(input.notes, 500);
  if (!input.consent) throw new ApiError("Veuillez accepter la politique de confidentialité pour envoyer la demande.");

  const roomIds = Array.from(new Set((input.roomIds ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0)));
  if (roomIds.length < 1 || roomIds.length > 5) throw new ApiError("Choisissez de 1 à 5 chambres.");

  const code = await tx(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(7421)");
    // Disponibilité revérifiée sous verrou : pas de double réservation entre deux visiteurs
    const avail = await roomAvailability(slot, { onlineOnly: true, client });
    const chosen = roomIds.map((id) => avail.find((r) => r.id === id));
    if (chosen.some((r) => !r)) throw new ApiError("Une chambre choisie n'est plus proposée. Actualisez la liste.", 409);
    const blocked = chosen.filter((r) => r && !r.available);
    if (blocked.length) {
      throw new ApiError(`Désolé, ${blocked.map((r) => roomDisplay(r!.label)).join(", ")} vient d'être réservée sur ce créneau. Choisissez-en une autre.`, 409);
    }
    const found = chosen as NonNullable<(typeof chosen)[number]>[];
    const capacity = found.reduce((s, r) => s + r.capacity, 0);
    if (guests > capacity) throw new ApiError(`Les chambres choisies accueillent ${capacity} personne(s) au maximum.`);
    const total = estimateTotal(found, slot.unit, slot.units);
    const year = new Date((now) * 60000).getUTCFullYear();
    const counter = await client.query("INSERT INTO request_counters (year, n) VALUES ($1, 1) ON CONFLICT (year) DO UPDATE SET n = request_counters.n + 1 RETURNING n", [year]);
    const code = `WEB-${year}-${String(counter.rows[0].n).padStart(4, "0")}`;
    const ins = await client.query(
      `INSERT INTO booking_requests (code, unit, units, arrival_date, arrival_time, departure_date, departure_time, start_min, end_min,
         guest_name, phone, email, guests, notes, total_estimate, ip_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
      [code, slot.unit, slot.units, slot.arrivalDate, slot.arrivalTime, slot.departureDate, slot.departureTime, slot.startMin, slot.endMin, name, phone, email, guests, notes, total, ipHash],
    );
    for (const r of found) {
      await client.query("INSERT INTO request_rooms (request_id, room_id, rate) VALUES ($1,$2,$3)", [ins.rows[0].id, r.id, r.rates[slot.unit]]);
    }
    return code;
  });

  const row = (await q<Row>("SELECT * FROM booking_requests WHERE code = $1", [code]))[0];
  const [request] = await withRooms([row]);

  const summary = summarize(request);
  const hotelMsg = `Nouvelle demande de réservation ${request.code}\n\n${summary}\n\nÀ traiter dans l'administration en ligne.`;
  const sent = await sendMail(settings.notifyEmail || settings.email, `Nouvelle demande ${request.code} — ${request.guestName}`, hotelMsg);
  if (sent) await q("UPDATE booking_requests SET notified = true WHERE id = $1", [request.id]);
  if (email) {
    await sendMail(
      email,
      `Votre demande ${request.code} — ${settings.hotelName}`,
      `Bonjour ${request.guestName},\n\nNous avons bien reçu votre demande de réservation. Elle sera confirmée par l'hôtel très prochainement.\n\n${summary}\n\nContact : WhatsApp ${settings.whatsapp}.\n${settings.hotelName}`,
    );
  }
  const wa = `https://wa.me/${whatsappNumber(settings.whatsapp)}?text=${encodeURIComponent(
    `Bonjour, je viens d'envoyer la demande ${request.code} sur le site (${request.guestName}, ${unitText(request.unit, request.units)} le ${frDay(request.arrivalDate)} à ${request.arrivalTime}).`,
  )}`;
  return { request: { ...request, notified: sent }, whatsappUrl: wa };
}

export function summarize(r: RequestDTO): string {
  const rooms = r.rooms.map((x) => `${roomDisplay(x.label)}${x.typeName ? ` (${x.typeName})` : ""}`).join(", ");
  return [
    `Formule : ${unitTitle(r.unit)} — ${unitText(r.unit, r.units)}`,
    `Arrivée : ${frDay(r.arrivalDate)} à ${r.arrivalTime}`,
    `Départ : ${frDay(r.departureDate)} à ${r.departureTime}`,
    `Chambres : ${rooms}`,
    `Personnes : ${r.guests}`,
    `Client : ${r.guestName} — ${r.phone}${r.email ? ` — ${r.email}` : ""}`,
    r.totalEstimate != null ? `Total estimé : ${r.totalEstimate.toLocaleString("fr-FR")} FCFA` : "Total : à confirmer par l'hôtel",
    r.notes ? `Message : ${r.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Confirmer, refuser ou annuler. Une demande refusée ou annulée libère aussitôt les chambres. */
export async function setRequestStatus(id: number, status: RequestStatus, note: string): Promise<RequestDTO> {
  if (!STATUSES.includes(status) || status === "nouvelle") throw new ApiError("Statut invalide.");
  const rows = await q<Row>("SELECT * FROM booking_requests WHERE id = $1", [id]);
  if (!rows[0]) throw new ApiError("Demande introuvable.", 404);
  const cur = String(rows[0].status);
  if (cur === status) throw new ApiError("Cette demande a déjà ce statut.");
  if (status === "confirmee" && cur !== "nouvelle") {
    // Réactivation d'une demande refusée/annulée : revérifier les chambres
    const slot = { startMin: Number(rows[0].start_min), endMin: Number(rows[0].end_min) };
    const mine = await q<{ room_id: number }>("SELECT room_id FROM request_rooms WHERE request_id = $1", [id]);
    const avail = await roomAvailability(slot, { onlineOnly: false, excludeRequestId: id });
    const bad = mine.filter((m) => !avail.find((a) => a.id === m.room_id)?.available);
    if (bad.length) throw new ApiError("Une des chambres n'est plus libre sur ce créneau : impossible de confirmer.", 409);
  }
  await q("UPDATE booking_requests SET status = $1, handled_note = $2, handled_at = now() WHERE id = $3", [status, optionalString(note, 300), id]);
  const [out] = await withRooms((await q<Row>("SELECT * FROM booking_requests WHERE id = $1", [id])));
  if (out.email && (status === "confirmee" || status === "refusee")) {
    const settings = await getSettings();
    await sendMail(
      out.email,
      `Demande ${out.code} ${status === "confirmee" ? "confirmée" : "non retenue"} — ${settings.hotelName}`,
      status === "confirmee"
        ? `Bonjour ${out.guestName},\n\nVotre réservation est confirmée.\n\n${summarize(out)}\n\nÀ bientôt,\n${settings.hotelName}`
        : `Bonjour ${out.guestName},\n\nNous ne pouvons malheureusement pas donner suite à votre demande ${out.code}.${out.handledNote ? `\n${out.handledNote}` : ""}\nContactez-nous par WhatsApp (${settings.whatsapp}) pour trouver une solution.\n\n${settings.hotelName}`,
    );
  }
  return out;
}

export async function publicRooms() {
  return (await listRooms({ onlineOnly: true })).map((r) => ({
    id: r.id,
    label: r.label,
    typeName: r.typeName,
    rates: r.rates,
    capacity: r.capacity,
    hasAc: r.hasAc,
    hasFan: r.hasFan,
    hasTv: r.hasTv,
    description: r.description,
    hasPhoto: r.hasPhoto,
    photoVersion: r.photoVersion,
    availableNow: r.status === "libre" && !r.busyNow,
    outOfService: r.status === "hors_service",
  }));
}
