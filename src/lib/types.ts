import type { StayUnit } from "@/lib/units";

export type RoomStatus = "libre" | "occupee" | "hors_service";
export type RequestStatus = "nouvelle" | "confirmee" | "refusee" | "annulee";

export type SettingsDTO = {
  hotelName: string;
  tagline: string;
  aboutText: string;
  whatsapp: string;
  phone: string;
  email: string;
  notifyEmail: string;
  address: string;
  city: string;
  mapsUrl: string;
  latitude: number;
  longitude: number;
  checkInTime: string;
  checkOutTime: string;
  halfDayHours: number;
  cleaningBufferMinutes: number;
  allowNuit: boolean;
  allowJour24: boolean;
  allowDemiJournee: boolean;
  allowHeure: boolean;
  bookingOpen: boolean;
  closedMessage: string;
};

export type RoomTypeDTO = {
  id: number;
  name: string;
  nightlyRate: number;
  priceDay: number | null;
  priceHalfDay: number | null;
  priceHour: number | null;
  description: string;
  roomCount: number;
};

export type RoomDTO = {
  id: number;
  label: string;
  typeId: number | null;
  typeName: string;
  nightlyRate: number;
  ownRate: number | null;
  rates: Record<StayUnit, number | null>;
  capacity: number;
  hasAc: boolean;
  hasFan: boolean;
  hasTv: boolean;
  description: string;
  hasPhoto: boolean;
  photoVersion: number;
  status: RoomStatus;
  statusNote: string;
  isActive: boolean;
  bookableOnline: boolean;
  /** Une réservation ou un séjour occupe la chambre en ce moment. */
  busyNow: boolean;
};

export type RoomAvailabilityDTO = RoomDTO & { available: boolean };

export type RoomInput = {
  label?: string;
  labels?: string[];
  typeId?: number | null;
  nightlyRate?: number | null;
  capacity?: number;
  hasAc?: boolean;
  hasFan?: boolean;
  hasTv?: boolean;
  description?: string;
  photo?: string;
  removePhoto?: boolean;
  status?: RoomStatus;
  statusNote?: string;
  isActive?: boolean;
  bookableOnline?: boolean;
};

export type AnnouncementDTO = {
  id: number;
  kind: "fermeture" | "evenement" | "info";
  title: string;
  message: string;
  startsOn: string | null;
  endsOn: string | null;
  isActive: boolean;
};

export type RequestDTO = {
  id: number;
  code: string;
  status: RequestStatus;
  unit: StayUnit;
  units: number;
  arrivalDate: string;
  arrivalTime: string;
  departureDate: string;
  departureTime: string;
  guestName: string;
  phone: string;
  email: string;
  guests: number;
  notes: string;
  paymentChoice: "sur_place" | "en_ligne";
  totalEstimate: number | null;
  handledNote: string;
  handledAt: string | null;
  createdAt: string;
  notified: boolean;
  rooms: { id: number; label: string; typeName: string; rate: number | null }[];
};

export type BookingInput = {
  unit?: StayUnit;
  units?: number;
  arrivalDate?: string;
  arrivalTime?: string;
  departureDate?: string;
  departureTime?: string;
  roomIds?: number[];
  guestName?: string;
  phone?: string;
  email?: string;
  guests?: number;
  notes?: string;
  consent?: boolean;
  /** Champ piège anti-spam : doit rester vide. */
  website?: string;
};
