"use client";

import { IconCheck, IconMail, IconPhone, IconUndo, IconX } from "@/components/icons";
import { Button, Tag } from "@/components/ui";
import { STATUS_INFO, durationText, periodText, timeAgo, waLink } from "@/lib/admin-format";
import { formatMoney } from "@/lib/money";
import type { RequestDTO } from "@/lib/types";
import { unitTitle } from "@/lib/units";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[0.92rem] text-ink">{children}</dd>
    </div>
  );
}

export function RequestCard({
  request: r,
  busy,
  onConfirm,
  onDecline,
}: {
  request: RequestDTO;
  busy: boolean;
  onConfirm: (r: RequestDTO) => void;
  onDecline: (r: RequestDTO, mode: "refuser" | "annuler") => void;
}) {
  const info = STATUS_INFO[r.status];
  const roomsText = r.rooms.map((x) => (/^\d/.test(x.label) ? `Chambre ${x.label}` : x.label) + (x.typeName ? ` (${x.typeName})` : "")).join(", ");
  return (
    <article className="panel overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-sand/60 px-4 py-2.5">
        <span className="font-display text-sm font-semibold text-ink">{r.code}</span>
        <Tag tone={info.tone}>{info.label}</Tag>
        <span className="ml-auto text-[0.75rem] text-muted">{timeAgo(r.createdAt)}</span>
      </div>

      <div className="space-y-4 p-4">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink">{r.guestName}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <a className="btn btn-ghost btn-sm" href={`tel:${r.phone.replace(/\s/g, "")}`}>
              <IconPhone width={14} height={14} /> {r.phone}
            </a>
            <a className="btn btn-ghost btn-sm" href={waLink(r.phone, `Bonjour ${r.guestName}, concernant votre demande ${r.code} à l'Hotel Fêmi…`)} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
            {r.email && (
              <a className="btn btn-ghost btn-sm" href={`mailto:${r.email}`}>
                <IconMail width={14} height={14} /> {r.email}
              </a>
            )}
          </div>
        </div>

        <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Detail label="Formule">{unitTitle(r.unit)} — {durationText(r)}</Detail>
          <Detail label="Période">{periodText(r)}</Detail>
          <Detail label="Chambres">{roomsText || "—"}</Detail>
          <Detail label="Personnes">{r.guests}</Detail>
          <Detail label="Total estimé">
            {r.totalEstimate != null ? <strong>{formatMoney(r.totalEstimate)}</strong> : <span className="text-muted">À confirmer (prix non fixé)</span>}
          </Detail>
          <Detail label="Paiement">{r.paymentChoice === "en_ligne" ? "En ligne" : "Sur place"}</Detail>
        </dl>

        {r.notes && (
          <p className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-[0.88rem] text-ink-soft">
            <span className="mb-0.5 block text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">Message du client</span>
            {r.notes}
          </p>
        )}
        {r.handledNote && (
          <p className="text-[0.82rem] text-muted">
            <strong>Note de l&apos;hôtel :</strong> {r.handledNote}
          </p>
        )}
        <p className="text-[0.74rem] text-muted">
          {r.notified ? "Alerte e-mail envoyée à l'hôtel." : "Alerte e-mail non envoyée (à vérifier dans Réglages)."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line bg-sand/40 px-4 py-3">
        {r.status === "nouvelle" && (
          <>
            <Button variant="primary" loading={busy} icon={<IconCheck width={15} height={15} />} onClick={() => onConfirm(r)}>
              Confirmer
            </Button>
            <Button variant="danger" disabled={busy} icon={<IconX width={15} height={15} />} onClick={() => onDecline(r, "refuser")}>
              Refuser
            </Button>
          </>
        )}
        {r.status === "confirmee" && (
          <Button variant="danger" disabled={busy} onClick={() => onDecline(r, "annuler")}>
            Annuler la réservation
          </Button>
        )}
        {(r.status === "refusee" || r.status === "annulee") && (
          <Button loading={busy} icon={<IconUndo width={15} height={15} />} onClick={() => onConfirm(r)}>
            Confirmer finalement
          </Button>
        )}
      </div>
    </article>
  );
}
