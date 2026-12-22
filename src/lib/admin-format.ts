import { frDate, frDateTime } from "@/lib/dates";
import type { RequestDTO, RequestStatus } from "@/lib/types";
import { unitText } from "@/lib/units";

export const STATUS_INFO: Record<RequestStatus, { label: string; tone: "neutral" | "palm" | "terre" | "or" | "info" }> = {
  nouvelle: { label: "Nouvelle", tone: "or" },
  confirmee: { label: "Confirmée", tone: "palm" },
  refusee: { label: "Refusée", tone: "terre" },
  annulee: { label: "Annulée", tone: "neutral" },
};

/** « 12/03/2027 → 14/03/2027 » (nuits) ou avec les heures (autres formules). */
export function periodText(r: Pick<RequestDTO, "unit" | "arrivalDate" | "arrivalTime" | "departureDate" | "departureTime">): string {
  return r.unit === "nuit"
    ? `${frDate(r.arrivalDate)} → ${frDate(r.departureDate)}`
    : `${frDateTime(r.arrivalDate, r.arrivalTime)} → ${frDateTime(r.departureDate, r.departureTime)}`;
}

export const durationText = (r: Pick<RequestDTO, "unit" | "units">) => unitText(r.unit, r.units);

/** Lien WhatsApp vers un client : « 0190123456 » → https://wa.me/2290190123456 */
export function waLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  const full = digits.startsWith("229") ? digits : `229${digits}`;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "hier" : `il y a ${d} jours`;
}
