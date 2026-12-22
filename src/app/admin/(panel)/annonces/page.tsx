"use client";

import { useState } from "react";
import { IconAlert, IconEdit, IconPlus, IconTrash } from "@/components/icons";
import { useToast } from "@/components/toast";
import { Button, EmptyState, ErrorState, Field, Modal, Notice, Segmented, SkeletonBlock, Tag, Toggle } from "@/components/ui";
import { api, errorMessage } from "@/lib/client";
import { frDate } from "@/lib/dates";
import { useResource } from "@/lib/hooks";
import type { AnnouncementDTO } from "@/lib/types";

const KIND_LABEL: Record<AnnouncementDTO["kind"], string> = {
  fermeture: "Fermeture",
  evenement: "Événement",
  info: "Information",
};

function localToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** État d'affichage d'une annonce sur le site, aujourd'hui. */
function visibility(a: AnnouncementDTO): { label: string; tone: "palm" | "info" | "neutral" } {
  const today = localToday();
  if (!a.isActive) return { label: "Désactivée", tone: "neutral" };
  if (a.startsOn && today < a.startsOn) return { label: "Programmée", tone: "info" };
  if (a.endsOn && today > a.endsOn) return { label: "Terminée", tone: "neutral" };
  return { label: "Affichée sur le site", tone: "palm" };
}

export default function AnnouncementsPage() {
  const { push } = useToast();
  const list = useResource<{ announcements: AnnouncementDTO[] }>("/api/admin/announcements");
  const [editor, setEditor] = useState<AnnouncementDTO | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const items = list.data?.announcements ?? [];

  async function call(path: string, init: RequestInit, success: string) {
    try {
      const res = await api<{ announcements: AnnouncementDTO[] }>(path, init);
      list.setData(res);
      push({ tone: "success", title: success });
      return true;
    } catch (err) {
      push({ tone: "error", title: "Action impossible", message: errorMessage(err) });
      return false;
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Annonces du site</h1>
          <p className="text-sm text-muted">Fermeture de l'hôtel, événements, informations : elles s'affichent en haut de la page d'accueil.</p>
        </div>
        <Button variant="accent" className="ml-auto" icon={<IconPlus width={14} height={14} />} onClick={() => setEditor("new")}>
          Nouvelle annonce
        </Button>
      </div>

      {list.loading && !list.data ? (
        <SkeletonBlock className="h-40 rounded-2xl" />
      ) : list.error && !list.data ? (
        <ErrorState message={list.error} onRetry={() => void list.reload()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconAlert width={28} height={28} />}
          title="Aucune annonce"
          message="Exemple : « Hôtel fermé du 24 au 26 décembre » ou « Soirée musicale samedi à 20 h »."
          action={<Button variant="primary" onClick={() => setEditor("new")}>Créer une annonce</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {items.map((a) => {
            const vis = visibility(a);
            return (
              <article key={a.id} className="panel flex flex-wrap items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag tone={a.kind === "fermeture" ? "terre" : a.kind === "evenement" ? "or" : "info"}>{KIND_LABEL[a.kind]}</Tag>
                    <Tag tone={vis.tone}>{vis.label}</Tag>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-ink">{a.title}</h3>
                  {a.message && <p className="mt-0.5 text-[0.9rem] text-ink-soft">{a.message}</p>}
                  <p className="mt-1 text-[0.78rem] text-muted">
                    {a.startsOn || a.endsOn
                      ? `${a.startsOn ? `Du ${frDate(a.startsOn)}` : "Dès maintenant"}${a.endsOn ? ` au ${frDate(a.endsOn)}` : ""}`
                      : "Sans date : affichée tant qu'elle est activée"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Toggle
                    checked={a.isActive}
                    onChange={(checked) => void call(`/api/admin/announcements/${a.id}`, { method: "PATCH", body: JSON.stringify({ isActive: checked }) }, checked ? "Annonce activée" : "Annonce désactivée")}
                    label="Activée"
                  />
                  <Button size="sm" icon={<IconEdit width={14} height={14} />} onClick={() => setEditor(a)}>Modifier</Button>
                  {confirmDelete === a.id ? (
                    <>
                      <Button size="sm" variant="danger" onClick={async () => { await call(`/api/admin/announcements/${a.id}`, { method: "DELETE" }, "Annonce supprimée"); setConfirmDelete(null); }}>Oui, supprimer</Button>
                      <Button size="sm" onClick={() => setConfirmDelete(null)}>Non</Button>
                    </>
                  ) : (
                    <Button size="sm" icon={<IconTrash width={14} height={14} />} onClick={() => setConfirmDelete(a.id)}>Supprimer</Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editor && (
        <AnnouncementEditor
          key={editor === "new" ? "new" : editor.id}
          announcement={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSave={async (input) => {
            const ok = editor === "new"
              ? await call("/api/admin/announcements", { method: "POST", body: JSON.stringify(input) }, "Annonce créée")
              : await call(`/api/admin/announcements/${editor.id}`, { method: "PATCH", body: JSON.stringify(input) }, "Annonce enregistrée");
            if (ok) setEditor(null);
          }}
        />
      )}
    </div>
  );
}

function AnnouncementEditor({
  announcement,
  onClose,
  onSave,
}: {
  announcement: AnnouncementDTO | null;
  onClose: () => void;
  onSave: (input: Partial<AnnouncementDTO>) => Promise<void>;
}) {
  const [kind, setKind] = useState<AnnouncementDTO["kind"]>(announcement?.kind ?? "info");
  const [title, setTitle] = useState(announcement?.title ?? "");
  const [message, setMessage] = useState(announcement?.message ?? "");
  const [startsOn, setStartsOn] = useState(announcement?.startsOn ?? "");
  const [endsOn, setEndsOn] = useState(announcement?.endsOn ?? "");
  const [isActive, setIsActive] = useState(announcement?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!title.trim()) return setError("Donnez un titre à l'annonce.");
    if (startsOn && endsOn && endsOn < startsOn) return setError("La date de fin doit être après la date de début.");
    setSaving(true);
    setError("");
    await onSave({ kind, title, message, startsOn: startsOn || null, endsOn: endsOn || null, isActive });
    setSaving(false);
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={announcement ? "Modifier l'annonce" : "Nouvelle annonce"}
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" loading={saving} onClick={save}>Enregistrer</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Notice tone="danger">{error}</Notice>}
        <div>
          <span className="label">Type</span>
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: "info", label: "Information" },
              { value: "evenement", label: "Événement" },
              { value: "fermeture", label: "Fermeture" },
            ]}
          />
        </div>
        <Field label="Titre" required>
          <input className="field" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Hôtel fermé pour travaux" autoFocus />
        </Field>
        <Field label="Message (facultatif)">
          <textarea className="field" rows={2} value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. Réouverture le 5 janvier." />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Afficher à partir du" hint="Vide = tout de suite">
            <input type="date" className="field" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </Field>
          <Field label="Jusqu'au (inclus)" hint="Vide = sans fin">
            <input type="date" className="field" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
          </Field>
        </div>
        <Toggle checked={isActive} onChange={setIsActive} label="Annonce activée" />
      </div>
    </Modal>
  );
}
