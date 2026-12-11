import "server-only";
import { NextResponse } from "next/server";
import { getAdmin, type AdminUser } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data as unknown as Record<string, unknown>, { status });
}

export function fail(error: unknown) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error("[api]", error);
  return NextResponse.json({ error: "Une erreur est survenue. Réessayez dans un instant." }, { status: 500 });
}

/** Routes publiques : base initialisée, aucune connexion demandée. */
export async function publicGuard() {
  await ensureReady();
}

/** Routes d'administration : session obligatoire + vérification de l'origine pour les modifications. */
export async function adminGuard(request?: Request): Promise<AdminUser> {
  await ensureReady();
  if (request && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (origin && host && new URL(origin).host !== host) throw new ApiError("Origine de la requête refusée.", 403);
  }
  const admin = await getAdmin();
  if (!admin) throw new ApiError("Session expirée. Merci de vous reconnecter.", 401);
  return admin;
}

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ApiError("Données envoyées illisibles.", 400);
  }
}

export function requiredString(value: unknown, label: string, max = 300): string {
  const s = String(value ?? "").trim();
  if (!s) throw new ApiError(`Le champ « ${label} » est obligatoire.`);
  if (s.length > max) throw new ApiError(`Le champ « ${label} » est trop long.`);
  return s;
}

export function optionalString(value: unknown, max = 2000): string {
  return String(value ?? "").trim().slice(0, max);
}

export function intIn(value: unknown, label: string, { min = 0, max = 1_000_000_000 } = {}): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new ApiError(`Valeur invalide pour « ${label} ».`);
  return Math.round(n);
}

export function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError("Élément introuvable.", 404);
  return id;
}
