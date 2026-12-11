import "server-only";
import type { PoolClient } from "pg";
import { ApiError, intIn, optionalString, requiredString } from "@/lib/api";
import { q } from "@/lib/db";
import { isISODate, isTime } from "@/lib/dates";
import { getSettings } from "@/lib/settings";
import { hotelNowMinutes } from "@/lib/time";
import type { RoomAvailabilityDTO, RoomDTO, RoomInput, RoomStatus, RoomTypeDTO } from "@/lib/types";
import { UNIT_MAX, endOf, fromMinutes, minutesOf, normalizeUnit, type StayUnit } from "@/lib/units";

type Row = Record<string, unknown>;
export const ROOM_STATUSES: RoomStatus[] = ["libre", "occupee", "hors_service"];

export function roomDisplay(label: string): string {
  const t = label.trim();
  return /^[A-Za-z]?\d{1,4}[A-Za-z]?$/.test(t) ? `Chambre ${t}` : t;
}

/* ------------------------------ types de chambres ------------------------------ */

const optPrice = (v: unknown, label: string): number | null =>
  v === null || v === undefined || v === "" ? null : intIn(v, label, { min: 0 });

function typeDTO(r: Row): RoomTypeDTO {
  return {
    id: Number(r.id),
    name: String(r.name),
    nightlyRate: Number(r.nightly_rate),
    priceDay: r.price_day == null ? null : Number(r.price_day),
    priceHalfDay: r.price_half_day == null ? null : Number(r.price_half_day),
    priceHour: r.price_hour == null ? null : Number(r.price_hour),
    description: String(r.description),
    roomCount: Number(r.room_count ?? 0),
  };
}

export async function listRoomTypes(): Promise<RoomTypeDTO[]> {
  const rows = await q<Row>(
    `SELECT t.*, (SELECT count(*) FROM rooms r WHERE r.type_id = t.id AND r.is_active) AS room_count
     FROM room_types t ORDER BY t.position, t.id`,
  );
  return rows.map(typeDTO);
}

type TypeInput = {
  name?: string;
  nightlyRate?: number;
  description?: string;
  priceDay?: number | null;
  priceHalfDay?: number | null;
  priceHour?: number | null;
};

export async function createRoomType(input: TypeInput): Promise<RoomTypeDTO[]> {
  const name = requiredString(input.name, "nom du type", 60);
  const dup = await q("SELECT 1 FROM room_types WHERE lower(name) = lower($1)", [name]);
  if (dup.length) throw new ApiError(`Le type « ${name} » existe déjà.`, 409);
  const pos = await q<{ n: number }>("SELECT count(*)::int AS n FROM room_types");
  await q(
    `INSERT INTO room_types (name, nightly_rate, description, price_day, price_half_day, price_hour, position)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      name,
      intIn(input.nightlyRate ?? 0, "prix par nuit"),
      optionalString(input.description, 300),
      optPrice(input.priceDay, "prix de la journée 24 h"),
      optPrice(input.priceHalfDay, "prix de la demi-journée"),
      optPrice(input.priceHour, "prix de l'heure"),
      pos[0].n,
    ],
  );
  return listRoomTypes();
}

export async function updateRoomType(id: number, input: TypeInput): Promise<RoomTypeDTO[]> {
  const found = await q<Row>("SELECT * FROM room_types WHERE id = $1", [id]);
  if (!found[0]) throw new ApiError("Type de chambre introuvable.", 404);
  const cur = typeDTO(found[0]);
  const name = input.name !== undefined ? requiredString(input.name, "nom du type", 60) : cur.name;
  if (name.toLowerCase() !== cur.name.toLowerCase()) {
    const dup = await q("SELECT 1 FROM room_types WHERE lower(name) = lower($1) AND id <> $2", [name, id]);
    if (dup.length) throw new ApiError(`Le type « ${name} » existe déjà.`, 409);
  }
  await q(
    `UPDATE room_types SET name=$1, nightly_rate=$2, description=$3, price_day=$4, price_half_day=$5, price_hour=$6 WHERE id=$7`,
    [
      name,
      input.nightlyRate !== undefined ? intIn(input.nightlyRate, "prix par nuit") : cur.nightlyRate,
      input.description !== undefined ? optionalString(input.description, 300) : cur.description,
      input.priceDay !== undefined ? optPrice(input.priceDay, "prix de la journée 24 h") : cur.priceDay,
      input.priceHalfDay !== undefined ? optPrice(input.priceHalfDay, "prix de la demi-journée") : cur.priceHalfDay,
      input.priceHour !== undefined ? optPrice(input.priceHour, "prix de l'heure") : cur.priceHour,
      id,
    ],
  );
  return listRoomTypes();
}

export async function deleteRoomType(id: number): Promise<RoomTypeDTO[]> {
  const used = await q<{ n: number }>("SELECT count(*)::int AS n FROM rooms WHERE type_id = $1", [id]);
  if (used[0].n > 0) throw new ApiError(`Ce type est utilisé par ${used[0].n} chambre(s). Changez d'abord leur type.`, 409);
  await q("DELETE FROM room_types WHERE id = $1", [id]);
  return listRoomTypes();
}

/* ---------------------------------- chambres ---------------------------------- */

function roomDTO(r: Row): RoomDTO {
  const own = r.nightly_rate == null ? null : Number(r.nightly_rate);
  const typeRate = r.t_rate == null ? 0 : Number(r.t_rate);
  const nightly = own ?? typeRate;
  const status = (ROOM_STATUSES as string[]).includes(String(r.status)) ? (String(r.status) as RoomStatus) : "libre";
  return {
    id: Number(r.id),
    label: String(r.label),
    typeId: r.type_id == null ? null : Number(r.type_id),
    typeName: r.type_name == null ? "" : String(r.type_name),
    nightlyRate: nightly,
    ownRate: own,
    rates: {
      nuit: nightly,
      jour24: r.price_day == null ? null : Number(r.price_day),
      demi_journee: r.price_half_day == null ? null : Number(r.price_half_day),
      heure: r.price_hour == null ? null : Number(r.price_hour),
    },
    capacity: Number(r.capacity),
    hasAc: Boolean(r.has_ac),
    hasFan: Boolean(r.has_fan),
    hasTv: Boolean(r.has_tv),
    description: String(r.description),
    hasPhoto: Boolean(r.has_photo),
    photoVersion: Number(r.pv ?? 0),
    status,
    statusNote: String(r.status_note),
    isActive: Boolean(r.is_active),
    bookableOnline: Boolean(r.bookable_online),
    busyNow: Boolean(r.busy_now),
  };
}

const ROOM_SELECT = `
  SELECT r.id, r.label, r.type_id, r.nightly_rate, r.capacity, r.has_ac, r.has_fan, r.has_tv, r.description,
         r.status, r.status_note, r.is_active, r.bookable_online,
         (r.photo <> '') AS has_photo, extract(epoch from r.updated_at)::bigint AS pv,
         t.name AS type_name, t.nightly_rate AS t_rate, t.price_day, t.price_half_day, t.price_hour,
         (EXISTS (SELECT 1 FROM occupancy_blocks b WHERE b.room_id = r.id AND b.start_min <= $1 AND b.end_min > $1)
          OR EXISTS (SELECT 1 FROM request_rooms rr JOIN booking_requests br ON br.id = rr.request_id
                     WHERE rr.room_id = r.id AND br.status IN ('nouvelle','confirmee') AND br.start_min <= $1 AND br.end_min > $1)
         ) AS busy_now
  FROM rooms r LEFT JOIN room_types t ON t.id = r.type_id`;

const natural = (a: RoomDTO, b: RoomDTO) => a.label.localeCompare(b.label, "fr", { numeric: true });

export async function listRooms({ includeInactive = false, onlineOnly = false } = {}): Promise<RoomDTO[]> {
  const where = [includeInactive ? "" : "r.is_active", onlineOnly ? "r.bookable_online" : ""].filter(Boolean).join(" AND ");
  const rows = await q<Row>(`${ROOM_SELECT} ${where ? `WHERE ${where}` : ""}`, [hotelNowMinutes()]);
  return rows.map(roomDTO).sort(natural);
}

export async function getRoom(id: number): Promise<RoomDTO> {
  const rows = await q<Row>(`${ROOM_SELECT} WHERE r.id = $2`, [hotelNowMinutes(), id]);
  if (!rows[0]) throw new ApiError("Chambre introuvable.", 404);
  return roomDTO(rows[0]);
}

export async function getRoomPhoto(id: number): Promise<{ mime: string; data: Buffer } | null> {
  const rows = await q<{ photo: string }>("SELECT photo FROM rooms WHERE id = $1", [id]);
  const photo = rows[0]?.photo;
  if (!photo) return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(photo);
  return m ? { mime: m[1], data: Buffer.from(m[2], "base64") } : null;
}

const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
function cleanPhoto(v: unknown): string {
  const s = String(v ?? "");
  if (!PHOTO_RE.test(s)) throw new ApiError("Photo non reconnue : utilisez une image JPG, PNG ou WebP.");
  if (s.length > 900_000) throw new ApiError("Photo trop lourde (maximum environ 650 Ko). Choisissez une image plus petite.");
  return s;
}

async function assertType(typeId: number | null | undefined) {
  if (typeId == null) return;
  const t = await q("SELECT 1 FROM room_types WHERE id = $1", [typeId]);
  if (!t.length) throw new ApiError("Type de chambre introuvable.", 404);
}

const cleanRate = (v: unknown) => (v === null || v === undefined || v === "" ? null : intIn(v, "prix par nuit"));

export async function createRooms(input: RoomInput): Promise<RoomDTO[]> {
  const raw = input.labels?.length ? input.labels : [input.label ?? ""];
  const labels = Array.from(new Set(raw.map((l) => String(l).trim()).filter(Boolean)));
  if (!labels.length) throw new ApiError("Indiquez au moins un numéro ou un nom de chambre.");
  if (labels.length > 200) throw new ApiError("Maximum 200 chambres à la fois.");
  if (labels.some((l) => l.length > 40)) throw new ApiError("Un nom de chambre est trop long (40 caractères maximum).");
  const existing = await q<{ label: string }>("SELECT label FROM rooms");
  const taken = new Set(existing.map((e) => e.label.toLowerCase()));
  const dups = labels.filter((l) => taken.has(l.toLowerCase()));
  if (dups.length) throw new ApiError(`Ces chambres existent déjà : ${dups.slice(0, 8).join(", ")}.`, 409);
  await assertType(input.typeId);
  if (input.photo && labels.length > 1) throw new ApiError("Ajoutez la photo après la création quand vous créez plusieurs chambres.");
  const photo = input.photo ? cleanPhoto(input.photo) : "";
  const ids: number[] = [];
  for (const label of labels) {
    const rows = await q<{ id: number }>(
      `INSERT INTO rooms (label, type_id, nightly_rate, capacity, has_ac, has_fan, has_tv, description, photo, bookable_online)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [
        label,
        input.typeId ?? null,
        cleanRate(input.nightlyRate),
        intIn(input.capacity ?? 2, "capacité", { min: 1, max: 20 }),
        Boolean(input.hasAc),
        Boolean(input.hasFan),
        Boolean(input.hasTv),
        optionalString(input.description, 500),
        photo,
        input.bookableOnline ?? true,
      ],
    );
    ids.push(rows[0].id);
  }
  return (await listRooms({ includeInactive: true })).filter((r) => ids.includes(r.id));
}

export async function updateRoom(id: number, input: RoomInput): Promise<RoomDTO> {
  const cur = await getRoom(id);
  const sets: string[] = ["updated_at = now()"];
  const vals: unknown[] = [];
  const set = (col: string, v: unknown) => {
    vals.push(v);
    sets.push(`${col} = $${vals.length}`);
  };
  if (input.label !== undefined) {
    const label = requiredString(input.label, "numéro ou nom de la chambre", 40);
    const dup = await q("SELECT 1 FROM rooms WHERE lower(label) = lower($1) AND id <> $2", [label, id]);
    if (dup.length) throw new ApiError(`La chambre « ${label} » existe déjà.`, 409);
    set("label", label);
  }
  if (input.typeId !== undefined) {
    await assertType(input.typeId);
    set("type_id", input.typeId);
  }
  if (input.nightlyRate !== undefined) set("nightly_rate", cleanRate(input.nightlyRate));
  if (input.capacity !== undefined) set("capacity", intIn(input.capacity, "capacité", { min: 1, max: 20 }));
  if (input.hasAc !== undefined) set("has_ac", Boolean(input.hasAc));
  if (input.hasFan !== undefined) set("has_fan", Boolean(input.hasFan));
  if (input.hasTv !== undefined) set("has_tv", Boolean(input.hasTv));
  if (input.description !== undefined) set("description", optionalString(input.description, 500));
  if (input.removePhoto) set("photo", "");
  if (input.photo) set("photo", cleanPhoto(input.photo));
  if (input.status !== undefined) {
    if (!ROOM_STATUSES.includes(input.status)) throw new ApiError("État de chambre inconnu.");
    set("status", input.status);
    set("status_note", input.status === "hors_service" ? optionalString(input.statusNote, 200) : "");
  } else if (input.statusNote !== undefined && cur.status === "hors_service") {
    set("status_note", optionalString(input.statusNote, 200));
  }
  if (input.isActive !== undefined) set("is_active", Boolean(input.isActive));
  if (input.bookableOnline !== undefined) set("bookable_online", Boolean(input.bookableOnline));
  vals.push(id);
  await q(`UPDATE rooms SET ${sets.join(", ")} WHERE id = $${vals.length}`, vals);
  return getRoom(id);
}

export async function deleteRoom(id: number): Promise<{ archived: boolean }> {
  await getRoom(id);
  const used = await q<{ n: number }>("SELECT count(*)::int AS n FROM request_rooms WHERE room_id = $1", [id]);
  if (used[0].n > 0) {
    await q("UPDATE rooms SET is_active = false, status = 'libre', status_note = '', updated_at = now() WHERE id = $1", [id]);
    return { archived: true };
  }
  await q("DELETE FROM rooms WHERE id = $1", [id]);
  return { archived: false };
}

/* ------------------------- créneaux, disponibilités, prix ------------------------- */

export type Slot = {
  unit: StayUnit;
  units: number;
  arrivalDate: string;
  arrivalTime: string;
  departureDate: string;
  departureTime: string;
  startMin: number;
  endMin: number;
};

/** Construit et valide le créneau demandé (départ recalculé pour les formules à durée fixe). */
export function buildSlot(
  input: {
    unit?: unknown;
    units?: unknown;
    arrivalDate?: unknown;
    arrivalTime?: unknown;
    departureDate?: unknown;
    departureTime?: unknown;
  },
  halfDayHours: number,
): Slot {
  const unit = normalizeUnit(input.unit);
  const arrivalDate = String(input.arrivalDate ?? "");
  const arrivalTime = String(input.arrivalTime ?? "");
  if (!isISODate(arrivalDate)) throw new ApiError("Date d'arrivée invalide.");
  if (!isTime(arrivalTime)) throw new ApiError("Heure d'arrivée invalide.");
  let departureDate: string;
  let departureTime: string;
  let units: number;
  if (unit === "nuit") {
    departureDate = String(input.departureDate ?? "");
    departureTime = String(input.departureTime ?? "");
    if (!isISODate(departureDate)) throw new ApiError("Date de départ invalide.");
    if (!isTime(departureTime)) throw new ApiError("Heure de départ invalide.");
    units = Math.round((minutesOf(departureDate, "00:00") - minutesOf(arrivalDate, "00:00")) / 1440);
    if (units < 1 || units > 60) throw new ApiError("Le séjour doit durer de 1 à 60 nuits.");
  } else {
    units = intIn(input.units ?? 1, "durée", { min: 1, max: UNIT_MAX[unit] });
    const end = endOf(arrivalDate, arrivalTime, unit, units, halfDayHours);
    departureDate = end.date;
    departureTime = end.time;
  }
  const startMin = minutesOf(arrivalDate, arrivalTime);
  const endMin = minutesOf(departureDate, departureTime);
  if (endMin <= startMin) throw new ApiError("Le départ doit être après l'arrivée.");
  return { unit, units, arrivalDate, arrivalTime, departureDate, departureTime, startMin, endMin };
}

export function unitPrice(room: Pick<RoomDTO, "rates">, unit: StayUnit): number | null {
  const p = room.rates[unit];
  return p != null && p > 0 ? p : null;
}

/** Estimation du total : unités × somme des prix ; null si un prix est « à confirmer ». */
export function estimateTotal(rooms: Pick<RoomDTO, "rates">[], unit: StayUnit, units: number): number | null {
  if (rooms.length === 0) return null;
  let sum = 0;
  for (const r of rooms) {
    const p = unitPrice(r, unit);
    if (p === null) return null;
    sum += p;
  }
  return sum * units;
}

type Exec = { query: PoolClient["query"] } | null;

/** Chambres libres sur le créneau, marge de ménage comprise. `onlineOnly` = seulement celles ouvertes à la réservation en ligne. */
export async function roomAvailability(
  slot: Pick<Slot, "startMin" | "endMin">,
  { onlineOnly = true, excludeRequestId = null as number | null, client = null as Exec } = {},
): Promise<RoomAvailabilityDTO[]> {
  const settings = await getSettings();
  const buffer = settings.cleaningBufferMinutes;
  const rooms = await listRooms({ onlineOnly });
  const sql = `
    SELECT room_id FROM occupancy_blocks WHERE $1 < end_min + $3 AND $2 + $3 > start_min
    UNION
    SELECT rr.room_id FROM request_rooms rr JOIN booking_requests br ON br.id = rr.request_id
     WHERE br.status IN ('nouvelle','confirmee') AND ($4::int IS NULL OR br.id <> $4)
       AND $1 < br.end_min + $3 AND $2 + $3 > br.start_min`;
  const params = [slot.startMin, slot.endMin, buffer, excludeRequestId];
  const res = client ? await client.query(sql, params) : { rows: await q<{ room_id: number }>(sql, params) };
  const busy = new Set((res.rows as { room_id: number }[]).map((r) => r.room_id));
  const now = hotelNowMinutes();
  return rooms.map((room) => ({
    ...room,
    available:
      room.status !== "hors_service" &&
      !busy.has(room.id) &&
      !(room.status === "occupee" && slot.startMin <= now && now < slot.endMin),
  }));
}

export const slotLabel = (s: Slot) =>
  `${fromMinutes(s.startMin).date} ${fromMinutes(s.startMin).time} → ${fromMinutes(s.endMin).date} ${fromMinutes(s.endMin).time}`;
