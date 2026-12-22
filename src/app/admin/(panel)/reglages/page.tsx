"use client";

import { useState, type FormEvent } from "react";
import { IconSave } from "@/components/icons";
import { useToast } from "@/components/toast";
import { Button, ErrorState, Field, Notice, SkeletonBlock, Toggle } from "@/components/ui";
import { api, errorMessage } from "@/lib/client";
import { useResource } from "@/lib/hooks";
import type { SettingsDTO } from "@/lib/types";

export default function SettingsPage() {
  const res = useResource<{ settings: SettingsDTO }>("/api/admin/settings");
  if (res.loading && !res.data) return <SkeletonBlock className="h-96 rounded-2xl" />;
  if (res.error && !res.data) return <ErrorState message={res.error} onRetry={() => void res.reload()} />;
  if (!res.data) return null;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Réglages</h1>
        <p className="text-sm text-muted">Tout ce qui s'affiche sur le site et le fonctionnement des réservations.</p>
      </div>
      <SettingsForm initial={res.data.settings} />
      <PasswordForm />
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-line bg-sand/60 px-5 py-3">
        <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
        {hint && <p className="text-[0.8rem] text-muted">{hint}</p>}
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function SettingsForm({ initial }: { initial: SettingsDTO }) {
  const { push } = useToast();
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [mailTest, setMailTest] = useState<{ tone: "palm" | "warning" | "danger"; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = <K extends keyof SettingsDTO>(key: K, value: SettingsDTO[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api<{ settings: SettingsDTO }>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ ...form, latitude: Number(form.latitude), longitude: Number(form.longitude) }),
      });
      setSaved(res.settings);
      setForm(res.settings);
      push({ tone: "success", title: "Réglages enregistrés", message: "Le site est à jour." });
    } catch (err) {
      push({ tone: "error", title: "Enregistrement impossible", message: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  async function testMail() {
    setTesting(true);
    setMailTest(null);
    try {
      const r = await api<{ configured: boolean; sent: boolean; to: string }>("/api/admin/test-mail", { method: "POST" });
      if (!r.configured) {
        setMailTest({ tone: "warning", text: "L'envoi d'e-mails n'est pas encore configuré (variable SMTP_URL à renseigner dans Vercel). Les demandes restent visibles dans l'onglet Demandes." });
      } else if (r.sent) {
        setMailTest({ tone: "palm", text: `E-mail de test envoyé à ${r.to}. Vérifiez votre boîte de réception (et les courriers indésirables).` });
      } else {
        setMailTest({ tone: "danger", text: "L'envoi a échoué : vérifiez SMTP_URL (adresse, mot de passe d'application) dans Vercel." });
      }
    } catch (err) {
      setMailTest({ tone: "danger", text: errorMessage(err) });
    } finally {
      setTesting(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6 pb-24">
      <Section title="Réservation en ligne" hint="Ouvrir ou fermer les demandes, et choisir les formules proposées aux clients.">
        <div className="sm:col-span-2">
          <Toggle checked={form.bookingOpen} onChange={(v) => set("bookingOpen", v)} label="Les réservations en ligne sont ouvertes" />
        </div>
        {!form.bookingOpen && (
          <Field label="Message affiché aux visiteurs" className="sm:col-span-2" hint="Ex. Nous sommes fermés jusqu'au 5 janvier. Contactez-nous par WhatsApp.">
            <input className="field" value={form.closedMessage} maxLength={300} onChange={(e) => set("closedMessage", e.target.value)} />
          </Field>
        )}
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
          <Toggle checked={form.allowNuit} onChange={(v) => set("allowNuit", v)} label="Nuit(s)" />
          <Toggle checked={form.allowJour24} onChange={(v) => set("allowJour24", v)} label="Journée de 24 h" />
          <Toggle checked={form.allowDemiJournee} onChange={(v) => set("allowDemiJournee", v)} label="Demi-journée" />
          <Toggle checked={form.allowHeure} onChange={(v) => set("allowHeure", v)} label="À l'heure" />
        </div>
      </Section>

      <Section title="Horaires et durées">
        <Field label="Heure d'arrivée habituelle"><input type="time" className="field" value={form.checkInTime} onChange={(e) => set("checkInTime", e.target.value)} /></Field>
        <Field label="Heure de départ habituelle"><input type="time" className="field" value={form.checkOutTime} onChange={(e) => set("checkOutTime", e.target.value)} /></Field>
        <Field label="Durée d'une demi-journée (heures)" hint="6 heures par défaut.">
          <input type="number" min={1} max={12} className="field tabular" value={form.halfDayHours} onChange={(e) => set("halfDayHours", Number(e.target.value))} />
        </Field>
        <Field label="Marge de ménage entre deux clients (minutes)" hint="Temps laissé libre dans une chambre entre deux séjours (30 par défaut).">
          <input type="number" min={0} max={240} step={5} className="field tabular" value={form.cleaningBufferMinutes} onChange={(e) => set("cleaningBufferMinutes", Number(e.target.value))} />
        </Field>
      </Section>

      <Section title="Coordonnées affichées sur le site">
        <Field label="Nom de l'hôtel" required><input className="field" value={form.hotelName} maxLength={80} onChange={(e) => set("hotelName", e.target.value)} /></Field>
        <Field label="Phrase d'accroche"><input className="field" value={form.tagline} maxLength={160} onChange={(e) => set("tagline", e.target.value)} /></Field>
        <Field label="Présentation (facultatif)" className="sm:col-span-2"><textarea className="field" rows={3} maxLength={1500} value={form.aboutText} onChange={(e) => set("aboutText", e.target.value)} /></Field>
        <Field label="Numéro WhatsApp" required hint="Les clients vous écrivent à ce numéro."><input className="field" inputMode="tel" value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></Field>
        <Field label="Téléphone"><input className="field" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="E-mail de contact"><input type="email" className="field" value={form.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Ville"><input className="field" value={form.city} onChange={(e) => set("city", e.target.value)} /></Field>
        <Field label="Adresse écrite (quartier, rue, repère)" className="sm:col-span-2"><input className="field" value={form.address} maxLength={200} onChange={(e) => set("address", e.target.value)} placeholder="Ex. Quartier …, à côté de …" /></Field>
        <Field label="Lien Google Maps" className="sm:col-span-2"><input className="field" value={form.mapsUrl} onChange={(e) => set("mapsUrl", e.target.value)} /></Field>
        <Field label="Latitude"><input className="field tabular" inputMode="decimal" value={String(form.latitude)} onChange={(e) => set("latitude", e.target.value as unknown as number)} /></Field>
        <Field label="Longitude"><input className="field tabular" inputMode="decimal" value={String(form.longitude)} onChange={(e) => set("longitude", e.target.value as unknown as number)} /></Field>
      </Section>

      <Section title="Alertes par e-mail" hint="À chaque nouvelle demande, un e-mail est envoyé à cette adresse.">
        <Field label="Adresse qui reçoit les alertes" className="sm:col-span-2">
          <input type="email" className="field" value={form.notifyEmail} onChange={(e) => set("notifyEmail", e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Button type="button" loading={testing} onClick={testMail}>Envoyer un e-mail de test</Button>
          <p className="mt-1 text-[0.75rem] text-muted">Enregistrez d'abord si vous venez de changer l'adresse.</p>
          {mailTest && <div className="mt-3"><Notice tone={mailTest.tone}>{mailTest.text}</Notice></div>}
        </div>
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <span className="text-sm text-muted">{dirty ? "Modifications non enregistrées" : "Tout est enregistré"}</span>
          <Button type="submit" variant="primary" className="ml-auto" disabled={!dirty} loading={saving} icon={<IconSave width={15} height={15} />}>
            Enregistrer
          </Button>
        </div>
      </div>
    </form>
  );
}

function PasswordForm() {
  const { push } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (next !== again) return setError("Les deux nouveaux mots de passe ne sont pas identiques.");
    setBusy(true);
    try {
      await api("/api/admin/password", { method: "POST", body: JSON.stringify({ current, next }) });
      setCurrent("");
      setNext("");
      setAgain("");
      push({ tone: "success", title: "Mot de passe modifié" });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel mb-24 overflow-hidden">
      <div className="border-b border-line bg-sand/60 px-5 py-3">
        <h2 className="font-display text-lg font-semibold text-ink">Mon mot de passe</h2>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-3">
        {error && <div className="sm:col-span-3"><Notice tone="danger">{error}</Notice></div>}
        <Field label="Mot de passe actuel"><input className="field" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required /></Field>
        <Field label="Nouveau mot de passe" hint="8 caractères minimum, avec une lettre et un chiffre."><input className="field" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required /></Field>
        <Field label="Répéter le nouveau"><input className="field" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required /></Field>
        <div className="sm:col-span-3"><Button type="submit" loading={busy}>Changer le mot de passe</Button></div>
      </div>
    </form>
  );
}
