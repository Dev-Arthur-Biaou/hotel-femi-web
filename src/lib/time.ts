/**
 * Heure de l'hôtel (Bénin : UTC+1, pas d'heure d'été). Le serveur en ligne tourne en UTC :
 * on raisonne toujours en « minutes locales » (comme minutesOf) pour éviter toute erreur de fuseau.
 */
export const HOTEL_UTC_OFFSET_MIN = 60;

export function hotelNowMinutes(): number {
  return Math.floor(Date.now() / 60000) + HOTEL_UTC_OFFSET_MIN;
}

export function hotelToday(): string {
  return new Date(hotelNowMinutes() * 60000).toISOString().slice(0, 10);
}
