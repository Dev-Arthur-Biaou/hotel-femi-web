"use client";

import { useEffect, useMemo, useState } from "react";
import { useAdmin } from "@/components/admin/admin-shell";
import { RequestCard } from "@/components/admin/request-card";
import { IconMail, IconRefresh } from "@/components/icons";
import { useToast } from "@/components/toast";
import { Button, EmptyState, ErrorState, Field, Modal, Segmented, SkeletonBlock } from "@/components/ui";
import { api, errorMessage } from "@/lib/client";
import { useResource } from "@/lib/hooks";
import type { RequestDTO, RequestStatus } from "@/lib/types";

type Filter = RequestStatus | "toutes";

export default function RequestsPage() {
  const { push } = useToast();
  const { refresh } = useAdmin();
  const list = useResource<{ requests: RequestDTO[]; newCount: number }>("/api/admin/requests");
  const { reload } = list;
  const [choice, setChoice] = useState<Filter | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<{ request: RequestDTO; mode: "refuser" | "annuler" } | null>(null);
  const [note, setNote] = useState("");

  // La liste se met à jour toute seule (nouvelles demandes)
  useEffect(() => {
    const timer = window.setInterval(() => void reload(true), 45_000);
    return () => window.clearInterval(timer);
  }, [reload]);

  const requests = useMemo(() => list.data?.requests ?? [], [list.data]);
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { nouvelle: 0, confirmee: 0, refusee: 0, annulee: 0, toutes: requests.length };
    for (const r of requests) c[r.status]++;
    return c;
  }, [requests]);
  const filter: Filter = choice ?? (counts.nouvelle > 0 ? "nouvelle" : "toutes");
  const visible = useMemo(() => (filter === "toutes" ? requests : requests.filter((r) => r.status === filter)), [requests, filter]);

  async function change(request: RequestDTO, status: RequestStatus, reason = "") {
    setBusyId(request.id);
    try {
      const res = await api<{ request: RequestDTO }>(`/api/admin/requests/${request.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note: reason }),
      });
      list.setData((cur) => (cur ? { ...cur, requests: cur.requests.map((r) => (r.id === request.id ? res.request : r)) } : cur));
      push({
        tone: "success",
        title: status === "confirmee" ? "Réservation confirmée" : status === "refusee" ? "Demande refusée" : "Réservation annulée",
        message: res.request.email ? "Le client a été prévenu par e-mail." : "Pensez à prévenir le client par WhatsApp ou téléphone.",
      });
      refresh();
      void reload(true);
    } catch (err) {
      push({ tone: "error", title: "Action impossible", message: errorMessage(err) });
    } finally {
      setBusyId(null);
    }
  }

  async function submitDialog() {
    if (!dialog) return;
    const { request, mode } = dialog;
    setDialog(null);
    await change(request, mode === "refuser" ? "refusee" : "annulee", note);
    setNote("");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-semibold text-ink">Demandes de réservation</h1>
        <Button size="sm" className="ml-auto" icon={<IconRefresh width={14} height={14} />} onClick={() => { void list.reload(); refresh(); }}>
          Actualiser
        </Button>
      </div>

      <div className="overflow-x-auto pb-1">
        <Segmented
          value={filter}
          onChange={(v) => setChoice(v)}
          options={[
            { value: "nouvelle", label: `Nouvelles (${counts.nouvelle})` },
            { value: "confirmee", label: `Confirmées (${counts.confirmee})` },
            { value: "refusee", label: `Refusées (${counts.refusee})` },
            { value: "annulee", label: `Annulées (${counts.annulee})` },
            { value: "toutes", label: `Toutes (${counts.toutes})` },
          ]}
        />
      </div>

      {list.loading && !list.data ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => <SkeletonBlock key={i} className="h-72 rounded-2xl" />)}
        </div>
      ) : list.error && !list.data ? (
        <ErrorState message={list.error} onRetry={() => void list.reload()} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<IconMail width={28} height={28} />}
          title={filter === "nouvelle" ? "Aucune nouvelle demande" : "Rien à afficher ici"}
          message={filter === "nouvelle" ? "Les demandes envoyées depuis le site apparaîtront ici, avec une alerte par e-mail." : "Changez de filtre pour voir les autres demandes."}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((r) => (
            <RequestCard
              key={r.id}
              request={r}
              busy={busyId === r.id}
              onConfirm={(req) => void change(req, "confirmee")}
              onDecline={(req, mode) => { setNote(""); setDialog({ request: req, mode }); }}
            />
          ))}
        </div>
      )}

      {dialog && (
        <Modal
          open
          onClose={() => setDialog(null)}
          title={dialog.mode === "refuser" ? `Refuser la demande ${dialog.request.code}` : `Annuler la réservation ${dialog.request.code}`}
          subtitle={dialog.request.guestName}
          footer={
            <>
              <Button onClick={() => setDialog(null)}>Retour</Button>
              <Button variant="danger" onClick={() => void submitDialog()}>
                {dialog.mode === "refuser" ? "Refuser la demande" : "Annuler la réservation"}
              </Button>
            </>
          }
        >
          <Field label="Message pour le client (facultatif)" hint={dialog.request.email ? "Il sera inclus dans l'e-mail envoyé au client." : "Le client n'a pas donné d'e-mail : prévenez-le par WhatsApp ou téléphone."}>
            <textarea className="field" rows={3} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Nous sommes complets ce week-end ; proposez-vous le lundi ?" autoFocus />
          </Field>
          <p className="mt-3 text-[0.8rem] text-muted">Les chambres seront aussitôt libérées pour d'autres clients.</p>
        </Modal>
      )}
    </div>
  );
}
