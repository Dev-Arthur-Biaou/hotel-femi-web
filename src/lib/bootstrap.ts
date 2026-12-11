import "server-only";
import { randomBytes, scryptSync } from "node:crypto";
import { pool, q } from "@/lib/db";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  hotel_name text NOT NULL DEFAULT 'Hotel Fêmi',
  tagline text NOT NULL DEFAULT 'Séjournez au cœur des Mamelles',
  about_text text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '0190825933',
  phone text NOT NULL DEFAULT '0190825933',
  email text NOT NULL DEFAULT 'hotelfemi@gmail.com',
  notify_email text NOT NULL DEFAULT 'hotelfemi@gmail.com',
  address text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT 'Savè, Bénin',
  maps_url text NOT NULL DEFAULT 'https://maps.app.goo.gl/QVrFtnGUKzrfthYn9',
  latitude numeric NOT NULL DEFAULT 8.027064,
  longitude numeric NOT NULL DEFAULT 2.479835,
  check_in_time text NOT NULL DEFAULT '14:00',
  check_out_time text NOT NULL DEFAULT '11:00',
  half_day_hours integer NOT NULL DEFAULT 6,
  cleaning_buffer_minutes integer NOT NULL DEFAULT 30,
  allow_nuit boolean NOT NULL DEFAULT true,
  allow_jour24 boolean NOT NULL DEFAULT true,
  allow_demi_journee boolean NOT NULL DEFAULT true,
  allow_heure boolean NOT NULL DEFAULT true,
  booking_open boolean NOT NULL DEFAULT true,
  closed_message text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS admin_users (
  id serial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS room_types (
  id serial PRIMARY KEY,
  name text NOT NULL,
  nightly_rate integer NOT NULL DEFAULT 0,
  price_day integer,
  price_half_day integer,
  price_hour integer,
  description text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0,
  local_id integer
);
CREATE TABLE IF NOT EXISTS rooms (
  id serial PRIMARY KEY,
  label text NOT NULL UNIQUE,
  type_id integer REFERENCES room_types(id) ON DELETE SET NULL,
  nightly_rate integer,
  capacity integer NOT NULL DEFAULT 2,
  has_ac boolean NOT NULL DEFAULT false,
  has_fan boolean NOT NULL DEFAULT false,
  has_tv boolean NOT NULL DEFAULT false,
  description text NOT NULL DEFAULT '',
  photo text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'libre',
  status_note text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  bookable_online boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  local_id integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS occupancy_blocks (
  id serial PRIMARY KEY,
  room_id integer NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  start_min bigint NOT NULL,
  end_min bigint NOT NULL,
  source text NOT NULL DEFAULT 'manuel',
  ref text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS occupancy_room_idx ON occupancy_blocks (room_id, start_min, end_min);
CREATE TABLE IF NOT EXISTS booking_requests (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'nouvelle',
  unit text NOT NULL DEFAULT 'nuit',
  units integer NOT NULL DEFAULT 1,
  arrival_date date NOT NULL,
  arrival_time text NOT NULL,
  departure_date date NOT NULL,
  departure_time text NOT NULL,
  start_min bigint NOT NULL,
  end_min bigint NOT NULL,
  guest_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL DEFAULT '',
  guests integer NOT NULL DEFAULT 1,
  notes text NOT NULL DEFAULT '',
  payment_choice text NOT NULL DEFAULT 'sur_place',
  total_estimate integer,
  handled_note text NOT NULL DEFAULT '',
  handled_at timestamptz,
  notified boolean NOT NULL DEFAULT false,
  local_stay_id integer,
  synced_at timestamptz,
  ip_hash text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS booking_requests_status_idx ON booking_requests (status, created_at DESC);
CREATE TABLE IF NOT EXISTS request_rooms (
  request_id integer NOT NULL REFERENCES booking_requests(id) ON DELETE CASCADE,
  room_id integer NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  rate integer,
  PRIMARY KEY (request_id, room_id)
);
CREATE TABLE IF NOT EXISTS announcements (
  id serial PRIMARY KEY,
  kind text NOT NULL DEFAULT 'info',
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  starts_on date,
  ends_on date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key text NOT NULL,
  window_start bigint NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);
CREATE TABLE IF NOT EXISTS request_counters (
  year integer PRIMARY KEY,
  n integer NOT NULL DEFAULT 0
);
`;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

declare global {
  var __hotelReady: Promise<void> | undefined;
}

async function init() {
  await pool.query(SCHEMA_SQL);
  await pool.query("INSERT INTO settings (id) VALUES (1) ON CONFLICT DO NOTHING");
  const types = await q<{ n: number }>("SELECT count(*)::int AS n FROM room_types");
  if (types[0].n === 0) {
    await pool.query(
      `INSERT INTO room_types (name, description, position) VALUES
       ('Ventilée', 'Chambre avec ventilateur', 0),
       ('Climatisée', 'Chambre avec climatisation', 1),
       ('Simple', 'Chambre simple', 2)`,
    );
  }
  const admins = await q<{ n: number }>("SELECT count(*)::int AS n FROM admin_users");
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (admins[0].n === 0 && email && password && password.length >= 8) {
    await pool.query("INSERT INTO admin_users (email, name, password_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [
      email,
      "Administrateur",
      hashPassword(password),
    ]);
  }
}

/** Crée les tables au premier appel (sans effacer l'existant) et le premier administrateur depuis ADMIN_EMAIL / ADMIN_PASSWORD. */
export function ensureReady(): Promise<void> {
  if (!globalThis.__hotelReady) {
    globalThis.__hotelReady = init().catch((error) => {
      globalThis.__hotelReady = undefined; // nouvelle tentative au prochain appel
      throw error;
    });
  }
  return globalThis.__hotelReady;
}
