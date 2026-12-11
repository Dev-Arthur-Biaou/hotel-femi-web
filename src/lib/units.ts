/**
 * Formules de location : nuit, journée de 24 h, demi-journée, heure.
 * Le séjour garde le champ « nights » comme NOMBRE D'UNITÉS ; l'unité dit ce qu'il compte.
 * Fichier partagé entre le serveur et le navigateur (aucune dépendance).
 */
export type StayUnit = "nuit" | "jour24" | "demi_journee" | "heure";

export const STAY_UNITS: StayUnit[] = ["nuit", "jour24", "demi_journee", "heure"];

const INFO: Record<StayUnit, { one: string; many: string; title: string; rate: string; per: string }> = {
  nuit: { one: "nuit", many: "nuits", title: "Nuit(s)", rate: "Prix par nuit", per: "par nuit" },
  jour24: { one: "journée de 24 h", many: "journées de 24 h", title: "Journée 24 h", rate: "Prix par journée de 24 h", per: "par 24 h" },
  demi_journee: { one: "demi-journée", many: "demi-journées", title: "Demi-journée", rate: "Prix par demi-journée", per: "par demi-journée" },
  heure: { one: "heure", many: "heures", title: "À l'heure", rate: "Prix par heure", per: "par heure" },
};

/** Nombre maximum d'unités pour les formules à durée fixe. */
export const UNIT_MAX: Record<Exclude<StayUnit, "nuit">, number> = { jour24: 60, demi_journee: 20, heure: 72 };

export function normalizeUnit(value: unknown): StayUnit {
  return STAY_UNITS.includes(value as StayUnit) ? (value as StayUnit) : "nuit";
}

export function unitTitle(unit: StayUnit): string {
  return INFO[unit].title;
}

export function unitRateLabel(unit: StayUnit): string {
  return INFO[unit].rate;
}

export function unitPer(unit: StayUnit): string {
  return INFO[unit].per;
}

/** « 1 nuit », « 3 nuits », « 2 heures »… */
export function unitText(unit: StayUnit, n: number): string {
  return `${n} ${n > 1 ? INFO[unit].many : INFO[unit].one}`;
}

/** Durée en heures d'une formule à durée fixe. */
export function unitHours(unit: Exclude<StayUnit, "nuit">, halfDayHours: number): number {
  return unit === "jour24" ? 24 : unit === "demi_journee" ? halfDayHours : 1;
}

/** Minutes écoulées depuis 1970 pour une date « AAAA-MM-JJ » et une heure « HH:MM » (sans fuseau). */
export function minutesOf(date: string, time: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1, h || 0, mi || 0) / 60000;
}

export function fromMinutes(minutes: number): { date: string; time: string } {
  const iso = new Date(minutes * 60000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** Départ calculé pour une formule à durée fixe : arrivée + (unités × durée). */
export function endOf(
  arrivalDate: string,
  arrivalTime: string,
  unit: Exclude<StayUnit, "nuit">,
  units: number,
  halfDayHours: number,
): { date: string; time: string } {
  return fromMinutes(minutesOf(arrivalDate, arrivalTime) + units * unitHours(unit, halfDayHours) * 60);
}
