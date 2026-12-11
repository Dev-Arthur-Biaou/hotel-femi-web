import "server-only";
import { ApiError, optionalString, requiredString } from "@/lib/api";
import { q } from "@/lib/db";
import { isISODate } from "@/lib/dates";
import { hotelToday } from "@/lib/time";
import type { AnnouncementDTO } from "@/lib/types";

type Row = Record<string, unknown>;
const KINDS = ["fermeture", "evenement", "info"];
const iso = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

function dto(r: Row): AnnouncementDTO {
  return {
    id: Number(r.id),
    kind: (KINDS.includes(String(r.kind)) ? String(r.kind) : "info") as AnnouncementDTO["kind"],
    title: String(r.title),
    message: String(r.message),
    startsOn: iso(r.starts_on),
    endsOn: iso(r.ends_on),
    isActive: Boolean(r.is_active),
  };
}

export async function listAnnouncements(): Promise<AnnouncementDTO[]> {
  return (await q<Row>("SELECT * FROM announcements ORDER BY created_at DESC")).map(dto);
}

/** Annonces visibles aujourd'hui sur le site. */
export async function activeAnnouncements(): Promise<AnnouncementDTO[]> {
  const today = hotelToday();
  return (
    await q<Row>(
      `SELECT * FROM announcements WHERE is_active AND (starts_on IS NULL OR starts_on <= $1) AND (ends_on IS NULL OR ends_on >= $1)
       ORDER BY (kind = 'fermeture') DESC, created_at DESC`,
      [today],
    )
  ).map(dto);
}

function clean(input: Partial<AnnouncementDTO>) {
  const kind = KINDS.includes(String(input.kind)) ? String(input.kind) : "info";
  const startsOn = input.startsOn || null;
  const endsOn = input.endsOn || null;
  for (const d of [startsOn, endsOn]) if (d && !isISODate(d)) throw new ApiError("Date invalide.");
  if (startsOn && endsOn && endsOn < startsOn) throw new ApiError("La date de fin doit être après la date de début.");
  return { kind, title: requiredString(input.title, "titre", 100), message: optionalString(input.message, 500), startsOn, endsOn, isActive: input.isActive ?? true };
}

export async function createAnnouncement(input: Partial<AnnouncementDTO>) {
  const c = clean(input);
  await q("INSERT INTO announcements (kind, title, message, starts_on, ends_on, is_active) VALUES ($1,$2,$3,$4,$5,$6)", [c.kind, c.title, c.message, c.startsOn, c.endsOn, Boolean(c.isActive)]);
  return listAnnouncements();
}

export async function updateAnnouncement(id: number, input: Partial<AnnouncementDTO>) {
  const cur = (await listAnnouncements()).find((a) => a.id === id);
  if (!cur) throw new ApiError("Annonce introuvable.", 404);
  const c = clean({ ...cur, ...input });
  await q("UPDATE announcements SET kind=$1, title=$2, message=$3, starts_on=$4, ends_on=$5, is_active=$6 WHERE id=$7", [c.kind, c.title, c.message, c.startsOn, c.endsOn, Boolean(c.isActive), id]);
  return listAnnouncements();
}

export async function deleteAnnouncement(id: number) {
  await q("DELETE FROM announcements WHERE id = $1", [id]);
  return listAnnouncements();
}
