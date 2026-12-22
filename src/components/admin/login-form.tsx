"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, Notice } from "@/components/ui";
import { api, errorMessage } from "@/lib/client";

export function LoginForm({ expired }: { expired: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/login", { method: "POST", body: JSON.stringify({ email, password }) });
      router.replace("/admin/demandes");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="admin-shell grid min-h-screen place-items-center p-5">
      <form onSubmit={submit} className="panel w-full max-w-md p-7">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-hotel-femi.png" alt="" className="h-14 w-14 object-contain" />
          <div>
            <p className="eyebrow">ADMINISTRATION</p>
            <h1 className="font-display text-2xl font-semibold text-ink">Hotel Fêmi</h1>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted">Accès réservé à l'équipe de l'hôtel.</p>
        <div className="mt-5 space-y-4">
          {expired && !error && <Notice tone="info">Votre session a expiré. Reconnectez-vous.</Notice>}
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label="E-mail">
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus />
          </Field>
          <Field label="Mot de passe">
            <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Button type="submit" variant="primary" className="w-full justify-center" loading={busy}>
            Se connecter
          </Button>
        </div>
        <Link href="/" className="mt-5 block text-center text-sm font-semibold text-palm">← Retour au site</Link>
      </form>
    </main>
  );
}
