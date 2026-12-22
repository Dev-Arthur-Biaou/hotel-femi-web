"use client";

import { useMemo, useRef, useState } from "react";
import {
  IconAlert,
  IconBed,
  IconCheck,
  IconEdit,
  IconPlus,
  IconRefresh,
  IconSettings,
  IconTrash,
  IconUpload,
} from "@/components/icons";
import { useToast } from "@/components/toast";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  Notice,
  Segmented,
  SkeletonBlock,
  Tag,
  Toggle,
  cn,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/client";
import { useResource } from "@/lib/hooks";
import { fileToResizedDataUrl, parseRoomLabels, roomDisplayName } from "@/lib/image";
import { formatMoney } from "@/lib/money";
import type { RoomDTO, RoomStatus, RoomTypeDTO, SettingsDTO } from "@/lib/types";

type Filter = "tous" | "libre" | "occupee" | "hors_service";
type TypeDraft = { name: string; rate: string; description: string; day: string; half: string; hour: string };

/** État affiché : un séjour en cours rend la chambre occupée, même si l'état manuel est « libre ». */
function shownState(room: RoomDTO): RoomStatus {
  if (room.status === "hors_service") return "hors_service";
  if (room.status === "occupee" || room.busyNow) return "occupee";
  return "libre";
}

const STATE_LABEL: Record<RoomStatus, string> = {
  libre: "Disponible",
  occupee: "Occupée",
  hors_service: "Hors service",
};

export default function RoomsPage() {
  const { push } = useToast();
  const rooms = useResource<{ rooms: RoomDTO[] }>("/api/admin/rooms");
  const types = useResource<{ types: RoomTypeDTO[] }>("/api/admin/room-types");

  const [filter, setFilter] = useState<Filter>("tous");
  const [typeFilter, setTypeFilter] = useState("tous");
  const [editor, setEditor] = useState<RoomDTO | "new" | null>(null);
  const [typesOpen, setTypesOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const list = useMemo(() => rooms.data?.rooms ?? [], [rooms.data]);
  const typeList = useMemo(() => types.data?.types ?? [], [types.data]);

  const counts = useMemo(() => {
    const c = { libre: 0, occupee: 0, hors_service: 0 };
    for (const r of list) c[shownState(r)]++;
    return c;
  }, [list]);

  const visible = useMemo(
    () =>
      list.filter((r) => {
        if (filter !== "tous" && shownState(r) !== filter) return false;
        if (typeFilter !== "tous" && String(r.typeId ?? "") !== typeFilter) return false;
        return true;
      }),
    [list, filter, typeFilter],
  );

  async function setStatus(room: RoomDTO, status: RoomStatus) {
    setBusyId(room.id);
    // Mise à jour immédiate à l'écran, annulée si le serveur refuse
    rooms.setData((cur) =>
      cur ? { rooms: cur.rooms.map((r) => (r.id === room.id ? { ...r, status, statusNote: status === "hors_service" ? r.statusNote : "" } : r)) } : cur,
    );
    try {
      await api(`/api/admin/rooms/${room.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      void rooms.reload(true);
    } catch (err) {
      rooms.setData((cur) => (cur ? { rooms: cur.rooms.map((r) => (r.id === room.id ? room : r)) } : cur));
      push({ tone: "error", title: "Changement impossible", message: errorMessage(err) });
    } finally {
      setBusyId(null);
    }
  }

  /** Active ou désactive la réservation en ligne d'une chambre, en un clic. */
  async function toggleOnline(room: RoomDTO) {
    setBusyId(room.id);
    const next = !room.bookableOnline;
    rooms.setData((cur) => (cur ? { rooms: cur.rooms.map((r) => (r.id === room.id ? { ...r, bookableOnline: next } : r)) } : cur));
    try {
      await api(`/api/admin/rooms/${room.id}`, { method: "PATCH", body: JSON.stringify({ bookableOnline: next }) });
      push({ tone: "success", title: next ? "Proposée sur le site" : "Retirée du site", message: roomDisplayName(room.label) });
      void rooms.reload(true);
    } catch (err) {
      rooms.setData((cur) => (cur ? { rooms: cur.rooms.map((r) => (r.id === room.id ? room : r)) } : cur));
      push({ tone: "error", title: "Changement impossible", message: errorMessage(err) });
    } finally {
      setBusyId(null);
    }
  }

  const loading = rooms.loading || types.loading;
  const error = rooms.error || types.error;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Disponibles", value: counts.libre, tone: "text-success" },
          { label: "Occupées", value: counts.occupee, tone: "text-terre" },
          { label: "Hors service", value: counts.hors_service, tone: "text-muted" },
          { label: "Total", value: list.length, tone: "text-palm" },
        ].map((card, i) => (
          <article key={card.label} className="panel anim-rise p-4" style={{ ["--d" as string]: `${i * 60}ms` }}>
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">{card.label}</p>
            <p className={cn("mt-1.5 font-display text-2xl font-semibold", card.tone)}>{card.value}</p>
          </article>
        ))}
      </div>

      <section className="panel anim-rise overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3.5">
          <Segmented
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "tous", label: "Toutes" },
              { value: "libre", label: "Disponibles" },
              { value: "occupee", label: "Occupées" },
              { value: "hors_service", label: "Hors service" },
            ]}
          />
          {typeList.length > 0 && (
            <select className="field" style={{ width: "auto" }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Type de chambre">
              <option value="tous">Tous les types</option>
              {typeList.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" icon={<IconRefresh width={14} height={14} />} onClick={() => { void rooms.reload(); void types.reload(true); }}>
              Actualiser
            </Button>
            <Button size="sm" icon={<IconSettings width={14} height={14} />} onClick={() => setTypesOpen(true)}>
              Types et tarifs
            </Button>
            <Button variant="accent" size="sm" icon={<IconPlus width={14} height={14} />} onClick={() => setEditor("new")}>
              Ajouter des chambres
            </Button>
          </div>
        </div>

        {loading && !rooms.data ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <SkeletonBlock key={i} className="h-72 rounded-2xl" />
            ))}
          </div>
        ) : error && !rooms.data ? (
          <ErrorState message={error} onRetry={() => { void rooms.reload(); void types.reload(); }} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={<IconBed width={28} height={28} />}
            title="Aucune chambre pour le moment"
            message="Ajoutez vos chambres une fois : numéro, type, prix et photo. Ensuite, il suffira de les choisir quand vous créez un séjour, et le logiciel refusera les doubles réservations."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {typeList.length === 0 && (
                  <Button variant="primary" onClick={() => setTypesOpen(true)}>
                    1. Créer les types (Ventilée, Climatisée, Simple)
                  </Button>
                )}
                <Button variant={typeList.length === 0 ? "ghost" : "primary"} icon={<IconPlus width={14} height={14} />} onClick={() => setEditor("new")}>
                  {typeList.length === 0 ? "2. Ajouter des chambres" : "Ajouter des chambres"}
                </Button>
              </div>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState icon={<IconBed width={28} height={28} />} title="Aucune chambre dans ce filtre" message="Changez le filtre pour voir les autres chambres." />
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.map((room) => (
              <RoomCard key={room.id} room={room} busy={busyId === room.id} onStatus={setStatus} onOnline={toggleOnline} onEdit={() => setEditor(room)} />
            ))}
          </div>
        )}
      </section>

      {list.length > 0 && (
        <Notice tone="palm" title="Comment ça marche">
          Un clic sur le gros bouton d'une chambre la fait passer de disponible à occupée (et inversement). « Hors service » la retire des réservations
          (travaux, panne). « Proposée sur le site » décide si les visiteurs peuvent la réserver en ligne. Les photos s'ajoutent avec « Modifier ».
        </Notice>
      )}

      {editor && (
        <RoomEditor
          key={editor === "new" ? "new" : editor.id}
          room={editor === "new" ? null : editor}
          types={typeList}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            setEditor(null);
            void rooms.reload(true);
            void types.reload(true);
            push({ tone: "success", title: message });
          }}
          onNeedTypes={() => { setEditor(null); setTypesOpen(true); }}
        />
      )}

      {typesOpen && (
        <TypesModal
          types={typeList}
          onClose={() => setTypesOpen(false)}
          onChanged={(next) => {
            types.setData({ types: next });
            void rooms.reload(true);
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function RoomCard({
  room,
  busy,
  onStatus,
  onOnline,
  onEdit,
}: {
  room: RoomDTO;
  busy: boolean;
  onStatus: (room: RoomDTO, status: RoomStatus) => void;
  onOnline: (room: RoomDTO) => void;
  onEdit: () => void;
}) {
  const state = shownState(room);
  const tone = state === "libre" ? "palm" : state === "occupee" ? "terre" : "neutral";
  return (
    <article className="panel anim-rise flex flex-col overflow-hidden">
      <div className="relative aspect-[16/10] bg-sand">
        {room.hasPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/rooms/${room.id}/photo?v=${room.photoVersion}`} alt={`Photo ${roomDisplayName(room.label)}`} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="mudcloth grid h-full w-full place-items-center text-palm/60">
            <IconBed width={42} height={42} />
          </div>
        )}
        <span className="absolute left-3 top-3">
          <Tag tone={tone} className="bg-surface/95 backdrop-blur">
            {STATE_LABEL[state]}
          </Tag>
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-semibold text-ink">{roomDisplayName(room.label)}</h3>
            <p className="text-[0.8rem] text-muted">{room.typeName || "Sans type"} · {room.capacity} pers. max</p>
          </div>
          <p className="shrink-0 text-right">
            <span className="tabular font-display text-base font-semibold text-palm">{formatMoney(room.nightlyRate)}</span>
            <span className="block text-[0.7rem] text-muted">par nuit</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {room.hasAc && <Tag tone="info">Climatisation</Tag>}
          {room.hasFan && <Tag>Ventilateur</Tag>}
          {room.hasTv && <Tag>Télévision</Tag>}
          {!room.hasAc && !room.hasFan && !room.hasTv && <span className="text-[0.75rem] text-muted">Équipements non précisés</span>}
        </div>

        {room.status === "hors_service" && room.statusNote && (
          <p className="flex items-start gap-1.5 text-[0.78rem] text-muted"><IconAlert width={13} height={13} className="mt-0.5 shrink-0" />{room.statusNote}</p>
        )}
        {room.busyNow && (
          <p className="text-[0.78rem] font-semibold text-terre">Réservée en ce moment (demande en ligne confirmée ou en attente)</p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => onOnline(room)}
          className={cn(
            "w-fit rounded-full border px-3 py-1 text-[0.74rem] font-semibold transition",
            room.bookableOnline ? "border-palm/40 bg-[rgba(18,101,82,0.08)] text-palm" : "border-line bg-sand text-muted",
          )}
          title="Cliquez pour changer"
        >
          {room.bookableOnline ? "● Proposée sur le site" : "○ Non proposée en ligne"}
        </button>

        <div className="mt-auto space-y-2 pt-1">
          {state === "hors_service" ? (
            <Button variant="primary" className="w-full justify-center" loading={busy} icon={<IconCheck width={15} height={15} />} onClick={() => onStatus(room, "libre")}>
              Remettre en service
            </Button>
          ) : room.busyNow ? (
            <Button className="w-full justify-center" disabled>
              Réservée en ce moment
            </Button>
          ) : state === "occupee" ? (
            <Button variant="primary" className="w-full justify-center" loading={busy} icon={<IconCheck width={15} height={15} />} onClick={() => onStatus(room, "libre")}>
              Libérer la chambre
            </Button>
          ) : (
            <Button variant="accent" className="w-full justify-center" loading={busy} onClick={() => onStatus(room, "occupee")}>
              Marquer occupée
            </Button>
          )}
          <div className="flex gap-2">
            {state !== "hors_service" && (
              <Button size="sm" className="flex-1 justify-center" disabled={busy || room.busyNow} title={room.busyNow ? "Une réservation est en cours dans cette chambre" : undefined} onClick={() => onStatus(room, "hors_service")}>
                Hors service
              </Button>
            )}
            <Button size="sm" className="flex-1 justify-center" icon={<IconEdit width={14} height={14} />} onClick={onEdit}>
              Modifier
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */

function RoomEditor({
  room,
  types,
  onClose,
  onSaved,
  onNeedTypes,
}: {
  room: RoomDTO | null;
  types: RoomTypeDTO[];
  onClose: () => void;
  onSaved: (message: string) => void;
  onNeedTypes: () => void;
}) {
  const creating = room === null;
  const fileRef = useRef<HTMLInputElement>(null);
  const [labelText, setLabelText] = useState(room?.label ?? "");
  const [typeId, setTypeId] = useState(String(room?.typeId ?? (types[0]?.id ?? "")));
  const [rate, setRate] = useState(room?.ownRate != null ? String(room.ownRate) : "");
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 2));
  const [hasAc, setHasAc] = useState(room?.hasAc ?? false);
  const [hasFan, setHasFan] = useState(room?.hasFan ?? false);
  const [hasTv, setHasTv] = useState(room?.hasTv ?? false);
  const [bookableOnline, setBookableOnline] = useState(room?.bookableOnline ?? true);
  const [description, setDescription] = useState(room?.description ?? "");
  const [statusNote, setStatusNote] = useState(room?.statusNote ?? "");
  const [photo, setPhoto] = useState<string | null>(null); // nouvelle photo (data URL)
  const [removePhoto, setRemovePhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [archiveAsk, setArchiveAsk] = useState(false);

  const labels = useMemo(() => (creating ? parseRoomLabels(labelText) : [labelText.trim()].filter(Boolean)), [creating, labelText]);
  const chosenType = types.find((t) => String(t.id) === typeId);
  const previewSrc = photo ?? (room?.hasPhoto && !removePhoto ? `/api/rooms/${room.id}/photo?v=${room.photoVersion}` : null);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      setPhoto(await fileToResizedDataUrl(file));
      setRemovePhoto(false);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function save() {
    setError("");
    if (labels.length === 0) return setError("Indiquez le numéro ou le nom de la chambre.");
    if (types.length > 0 && !typeId) return setError("Choisissez le type de chambre.");
    if (rate !== "" && !(Number(rate) >= 0)) return setError("Le prix par nuit n'est pas valide.");
    setSaving(true);
    try {
      const common = {
        typeId: typeId ? Number(typeId) : null,
        nightlyRate: rate === "" ? null : Number(rate),
        capacity: Number(capacity) || 2,
        hasAc,
        hasFan,
        hasTv,
        description,
        bookableOnline,
      };
      if (creating) {
        await api("/api/admin/rooms", {
          method: "POST",
          body: JSON.stringify({ ...common, labels, ...(photo && labels.length === 1 ? { photo } : {}) }),
        });
        onSaved(labels.length > 1 ? `${labels.length} chambres ajoutées` : "Chambre ajoutée");
      } else {
        await api(`/api/admin/rooms/${room.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...common,
            label: labels[0],
            statusNote: room.status === "hors_service" ? statusNote : undefined,
            ...(photo ? { photo } : {}),
            ...(removePhoto && !photo ? { removePhoto: true } : {}),
          }),
        });
        onSaved("Chambre enregistrée");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!room) return;
    setSaving(true);
    try {
      const result = await api<{ archived: boolean }>(`/api/admin/rooms/${room.id}`, { method: "DELETE" });
      onSaved(result.archived ? "Chambre retirée de la liste (historique conservé)" : "Chambre supprimée");
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={creating ? "Ajouter des chambres" : `Modifier ${roomDisplayName(room.label)}`}
      subtitle={creating ? "Une chambre, ou plusieurs d'un coup (ex. 101-110)" : undefined}
      width="max-w-2xl"
      footer={
        <>
          {!creating && (
            archiveAsk ? (
              <>
                <span className="mr-auto text-[0.8rem] text-ink-soft">Retirer cette chambre ?</span>
                <Button size="sm" onClick={() => setArchiveAsk(false)}>Non</Button>
                <Button size="sm" variant="danger" loading={saving} onClick={remove}>Oui, retirer</Button>
              </>
            ) : (
              <Button size="sm" variant="danger" className="mr-auto" icon={<IconTrash width={14} height={14} />} onClick={() => setArchiveAsk(true)}>
                Retirer
              </Button>
            )
          )}
          {!archiveAsk && (
            <>
              <Button onClick={onClose}>Annuler</Button>
              <Button variant="primary" loading={saving} onClick={save}>
                {creating ? (labels.length > 1 ? `Ajouter ${labels.length} chambres` : "Ajouter la chambre") : "Enregistrer"}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {error && <Notice tone="danger">{error}</Notice>}

        {types.length === 0 && (
          <Notice tone="warning" title="Aucun type de chambre">
            Les types (Ventilée, Climatisée, Simple…) donnent le prix par défaut.{" "}
            <button type="button" className="font-bold underline" onClick={onNeedTypes}>Créer les types maintenant</button>
          </Notice>
        )}

        {creating ? (
          <Field label="Numéros ou noms des chambres" required hint="Un seul (101), plusieurs séparés par une virgule (101, 102, 105) ou une plage (101-110).">
            <textarea className="field min-h-[3.2rem]" rows={2} value={labelText} onChange={(e) => setLabelText(e.target.value)} placeholder="101-110" autoFocus />
            {labels.length > 1 && <span className="mt-1 block text-[0.75rem] font-semibold text-palm">{labels.length} chambres : {labels.slice(0, 12).join(", ")}{labels.length > 12 ? "…" : ""}</span>}
          </Field>
        ) : (
          <Field label="Numéro ou nom de la chambre" required>
            <input className="field" value={labelText} onChange={(e) => setLabelText(e.target.value)} maxLength={40} />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Type" required={types.length > 0}>
            <select className="field" value={typeId} onChange={(e) => setTypeId(e.target.value)} disabled={types.length === 0}>
              {types.length === 0 && <option value="">—</option>}
              {types.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Prix par nuit (FCFA)" hint={chosenType ? `Vide = prix du type (${formatMoney(chosenType.nightlyRate)})` : "Vide = prix du type"}>
            <input type="number" min={0} step={500} className="field tabular" value={rate} onChange={(e) => setRate(e.target.value)} placeholder={chosenType ? String(chosenType.nightlyRate) : "0"} />
          </Field>
          <Field label="Personnes max">
            <input type="number" min={1} max={20} className="field tabular" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <Toggle checked={hasAc} onChange={setHasAc} label="Climatisation" />
          <Toggle checked={hasFan} onChange={setHasFan} label="Ventilateur" />
          <Toggle checked={hasTv} onChange={setHasTv} label="Télévision" />
        </div>
        <Toggle checked={bookableOnline} onChange={setBookableOnline} label="Proposée à la réservation en ligne sur le site" />

        <Field label="Description (facultatif)" hint="Ex. douche interne avec lavabo, miroir et WC ; lit double ; calme.">
          <textarea className="field" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>

        {!creating && room.status === "hors_service" && (
          <Field label="Raison de l'absence (facultatif)">
            <input className="field" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} maxLength={200} placeholder="Climatiseur en panne, peinture…" />
          </Field>
        )}

        {(creating ? labels.length <= 1 : true) ? (
          <div>
            <span className="label">Photo de la chambre</span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid h-20 w-32 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-sand text-palm/60">
                {previewSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewSrc} alt="Aperçu" className="h-full w-full object-cover" />
                ) : (
                  <IconBed width={26} height={26} />
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              <Button size="sm" icon={<IconUpload width={14} height={14} />} onClick={() => fileRef.current?.click()}>
                {previewSrc ? "Changer la photo" : "Choisir une photo"}
              </Button>
              {previewSrc && (
                <Button size="sm" onClick={() => { setPhoto(null); setRemovePhoto(true); }}>
                  Retirer la photo
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-[0.74rem] text-muted">La photo est réduite automatiquement. Prise avec le téléphone ou depuis un fichier.</p>
          </div>
        ) : (
          <p className="text-[0.78rem] text-muted">Les photos s'ajoutent ensuite, chambre par chambre, avec « Modifier ».</p>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function TypesModal({
  types,
  onClose,
  onChanged,
}: {
  types: RoomTypeDTO[];
  onClose: () => void;
  onChanged: (types: RoomTypeDTO[]) => void;
}) {
  const { push } = useToast();
  const settings = useResource<{ settings: SettingsDTO }>("/api/admin/settings");
  const halfDay = settings.data?.settings.halfDayHours ?? 6;
  const [drafts, setDrafts] = useState<Record<number, TypeDraft>>({});
  const [newName, setNewName] = useState("");
  const [newRate, setNewRate] = useState("");
  const [busy, setBusy] = useState(false);

  const asPrice = (v: string) => (v.trim() === "" ? null : Number(v));
  const draftOf = (t: RoomTypeDTO): TypeDraft =>
    drafts[t.id] ?? {
      name: t.name,
      rate: String(t.nightlyRate),
      description: t.description,
      day: t.priceDay == null ? "" : String(t.priceDay),
      half: t.priceHalfDay == null ? "" : String(t.priceHalfDay),
      hour: t.priceHour == null ? "" : String(t.priceHour),
    };
  const dirty = (t: RoomTypeDTO) => {
    const d = draftOf(t);
    return (
      d.name !== t.name ||
      Number(d.rate) !== t.nightlyRate ||
      d.description !== t.description ||
      asPrice(d.day) !== t.priceDay ||
      asPrice(d.half) !== t.priceHalfDay ||
      asPrice(d.hour) !== t.priceHour
    );
  };

  async function createDefaults() {
    setBusy(true);
    try {
      let res: { types: RoomTypeDTO[] } | null = null;
      for (const name of ["Ventilée", "Climatisée", "Simple"]) {
        res = await api<{ types: RoomTypeDTO[] }>("/api/admin/room-types", { method: "POST", body: JSON.stringify({ name }) });
      }
      if (res) onChanged(res.types);
      push({ tone: "success", title: "Types créés", message: "Indiquez maintenant leurs prix." });
    } catch (err) {
      push({ tone: "error", title: "Action impossible", message: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function call(path: string, init: RequestInit, success?: string) {
    setBusy(true);
    try {
      const res = await api<{ types: RoomTypeDTO[] }>(path, init);
      onChanged(res.types);
      if (success) push({ tone: "success", title: success });
      return true;
    } catch (err) {
      push({ tone: "error", title: "Action impossible", message: errorMessage(err) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Types de chambres et tarifs" subtitle="Prix de chaque formule par type de chambre. Le prix de la nuit s'applique aux chambres sans prix propre." width="max-w-2xl" footer={<Button variant="primary" onClick={onClose}>Terminé</Button>}>
      <div className="space-y-3">
        {types.length === 0 && (
          <Notice tone="info">
            Aucun type pour le moment.{" "}
<button type="button" className="font-bold underline" disabled={busy} onClick={createDefaults}>
              Créer Ventilée, Climatisée et Simple
            </button>
          </Notice>
        )}
        {types.map((t) => {
          const d = draftOf(t);
          return (
            <div key={t.id} className="rounded-2xl border border-line bg-overlay p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
                <input className="field" value={d.name} maxLength={60} aria-label="Nom du type" onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, name: e.target.value } })} />
                <input type="number" min={0} step={500} className="field tabular" value={d.rate} aria-label="Prix par nuit" onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, rate: e.target.value } })} />
              </div>
              <input className="field mt-2" value={d.description} maxLength={300} placeholder="Description (facultatif)" aria-label="Description" onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, description: e.target.value } })} />
              <p className="mb-1 mt-3 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted">Autres formules (laissez vide si non proposé)</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-[0.72rem] text-muted">
                  Journée 24 h
                  <input type="number" min={0} step={500} className="field tabular mt-1" value={d.day} placeholder="—" onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, day: e.target.value } })} />
                </label>
                <label className="text-[0.72rem] text-muted">
                  Demi-journée ({halfDay} h)
                  <input type="number" min={0} step={500} className="field tabular mt-1" value={d.half} placeholder="—" onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, half: e.target.value } })} />
                </label>
                <label className="text-[0.72rem] text-muted">
                  Heure (réglé à chaque location si vide)
                  <input type="number" min={0} step={100} className="field tabular mt-1" value={d.hour} placeholder="—" onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, hour: e.target.value } })} />
                </label>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Tag>{t.roomCount} chambre{t.roomCount > 1 ? "s" : ""}</Tag>
                <span className="text-[0.75rem] text-muted">Nuit en FCFA (champ du haut)</span>
                <span className="ml-auto flex gap-2">
                  {dirty(t) && (
                    <Button size="sm" variant="primary" loading={busy} onClick={async () => {
                      const ok = await call(`/api/admin/room-types/${t.id}`, { method: "PATCH", body: JSON.stringify({ name: d.name, nightlyRate: Number(d.rate) || 0, description: d.description, priceDay: asPrice(d.day), priceHalfDay: asPrice(d.half), priceHour: asPrice(d.hour) }) }, "Type enregistré");
                      if (ok) setDrafts((cur) => { const next = { ...cur }; delete next[t.id]; return next; });
                    }}>
                      Enregistrer
                    </Button>
                  )}
                  <Button size="sm" variant="danger" disabled={busy || t.roomCount > 0} title={t.roomCount > 0 ? "Changez d'abord le type des chambres concernées" : "Supprimer ce type"} icon={<IconTrash width={13} height={13} />} onClick={() => call(`/api/admin/room-types/${t.id}`, { method: "DELETE" }, "Type supprimé")}>
                    Supprimer
                  </Button>
                </span>
              </div>
            </div>
          );
        })}

        <div className="rounded-2xl border border-dashed border-line-strong p-3">
          <p className="mb-2 text-[0.8rem] font-semibold text-ink">Nouveau type</p>
          <div className="grid gap-2 sm:grid-cols-[1fr_9rem_auto]">
            <input className="field" value={newName} maxLength={60} placeholder="Ex. Climatisée VIP" onChange={(e) => setNewName(e.target.value)} />
            <input type="number" min={0} step={500} className="field tabular" value={newRate} placeholder="Prix / nuit" onChange={(e) => setNewRate(e.target.value)} />
            <Button variant="accent" loading={busy} icon={<IconPlus width={14} height={14} />} disabled={!newName.trim()} onClick={async () => {
              const ok = await call("/api/admin/room-types", { method: "POST", body: JSON.stringify({ name: newName, nightlyRate: Number(newRate) || 0 }) }, "Type ajouté");
              if (ok) { setNewName(""); setNewRate(""); }
            }}>
              Ajouter
            </Button>
          </div>
        </div>
        <p className="text-[0.75rem] text-muted">Modifier un prix ne change pas les séjours déjà créés.</p>
      </div>
    </Modal>
  );
}
