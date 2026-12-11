import "server-only";
import { ApiError, intIn, optionalString, requiredString } from "@/lib/api";
import { q } from "@/lib/db";
import { isTime } from "@/lib/dates";
import type { SettingsDTO } from "@/lib/types";

type Row = Record<string, unknown>;

function toDTO(r: Row): SettingsDTO {
  return {
    hotelName: String(r.hotel_name),
    tagline: String(r.tagline),
    aboutText: String(r.about_text),
    whatsapp: String(r.whatsapp),
    phone: String(r.phone),
    email: String(r.email),
    notifyEmail: String(r.notify_email),
    address: String(r.address),
    city: String(r.city),
    mapsUrl: String(r.maps_url),
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    checkInTime: String(r.check_in_time),
    checkOutTime: String(r.check_out_time),
    halfDayHours: Number(r.half_day_hours),
    cleaningBufferMinutes: Number(r.cleaning_buffer_minutes),
    allowNuit: Boolean(r.allow_nuit),
    allowJour24: Boolean(r.allow_jour24),
    allowDemiJournee: Boolean(r.allow_demi_journee),
    allowHeure: Boolean(r.allow_heure),
    bookingOpen: Boolean(r.booking_open),
    closedMessage: String(r.closed_message),
  };
}

export async function getSettings(): Promise<SettingsDTO> {
  const rows = await q<Row>("SELECT * FROM settings WHERE id = 1");
  return toDTO(rows[0]);
}

/** Numéro pour wa.me : « 0190825933 » → « 2290190825933 » (indicatif du Bénin). */
export function whatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("229")) return digits;
  return `229${digits}`;
}

export async function saveSettings(input: Partial<SettingsDTO>): Promise<SettingsDTO> {
  const cur = await getSettings();
  const m = { ...cur, ...input };
  const email = optionalString(m.email, 120);
  const notify = optionalString(m.notifyEmail, 120);
  for (const e of [email, notify]) {
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new ApiError("Adresse e-mail invalide.");
  }
  if (!isTime(m.checkInTime) || !isTime(m.checkOutTime)) throw new ApiError("Heures d'arrivée et de départ invalides (ex. 14:00).");
  const lat = Number(m.latitude);
  const lng = Number(m.longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new ApiError("Coordonnées GPS invalides.");
  }
  await q(
    `UPDATE settings SET hotel_name=$1, tagline=$2, about_text=$3, whatsapp=$4, phone=$5, email=$6, notify_email=$7,
       address=$8, city=$9, maps_url=$10, latitude=$11, longitude=$12, check_in_time=$13, check_out_time=$14,
       half_day_hours=$15, cleaning_buffer_minutes=$16, allow_nuit=$17, allow_jour24=$18, allow_demi_journee=$19,
       allow_heure=$20, booking_open=$21, closed_message=$22, updated_at=now() WHERE id=1`,
    [
      requiredString(m.hotelName, "nom de l'hôtel", 80),
      optionalString(m.tagline, 160),
      optionalString(m.aboutText, 1500),
      requiredString(m.whatsapp, "numéro WhatsApp", 30),
      optionalString(m.phone, 30),
      email,
      notify,
      optionalString(m.address, 200),
      optionalString(m.city, 100),
      optionalString(m.mapsUrl, 300),
      lat,
      lng,
      m.checkInTime,
      m.checkOutTime,
      intIn(m.halfDayHours, "durée de la demi-journée", { min: 1, max: 12 }),
      intIn(m.cleaningBufferMinutes, "marge de ménage", { min: 0, max: 240 }),
      Boolean(m.allowNuit),
      Boolean(m.allowJour24),
      Boolean(m.allowDemiJournee),
      Boolean(m.allowHeure),
      Boolean(m.bookingOpen),
      optionalString(m.closedMessage, 300),
    ],
  );
  return getSettings();
}

/** Réglages visibles par le public (jamais l'e-mail de notification). */
export function publicSettings(s: SettingsDTO) {
  return {
    hotelName: s.hotelName,
    tagline: s.tagline,
    aboutText: s.aboutText,
    whatsapp: s.whatsapp,
    whatsappDigits: whatsappNumber(s.whatsapp),
    phone: s.phone,
    email: s.email,
    address: s.address,
    city: s.city,
    mapsUrl: s.mapsUrl,
    latitude: s.latitude,
    longitude: s.longitude,
    checkInTime: s.checkInTime,
    checkOutTime: s.checkOutTime,
    halfDayHours: s.halfDayHours,
    allowNuit: s.allowNuit,
    allowJour24: s.allowJour24,
    allowDemiJournee: s.allowDemiJournee,
    allowHeure: s.allowHeure,
    bookingOpen: s.bookingOpen,
    closedMessage: s.closedMessage,
  };
}
