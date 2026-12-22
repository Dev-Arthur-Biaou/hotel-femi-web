# AGENTS.md — Consignes pour Codex (et tout autre assistant) sur ce dépôt

> Lisez ce fichier **en premier**, puis `HANDOFF-WEB.md` (état d'avancement, décisions, journal).
> Claude (Anthropic) et Codex (OpenAI) se relaient sur ce projet : le journal de `HANDOFF-WEB.md` est la mémoire commune.

## 1. Le projet en deux phrases

Site web de **réservation en ligne de l'Hotel Fêmi (Savè, Bénin)** avec une **administration en ligne**, relié par synchronisation (toutes les 1 à 5 minutes) au **logiciel de gestion local** de l'hôtel (autre dépôt : `Dev-Arthur-Biaou/Gestion-HOTEL-FEMI`, Next.js + PostgreSQL sur le PC de la réception).
Les demandes du site sont stockées dans une base en ligne en attendant que le logiciel local les récupère.

Le propriétaire n'est pas développeur : **tout doit rester simple, configurable en quelques clics, en français**, utilisable sur téléphone.

## 2. Décisions déjà prises (ne pas les remettre en cause sans demander)

- **Langue** : toute l'interface et les messages sont en français.
- **Formules de location** : `nuit` (plusieurs jours = plusieurs nuits), `jour24` (24 h), `demi_journee` (6 h, réglable), `heure` (prix réglé à la main si non fixé). Chaque formule est activable/désactivable dans les réglages.
- **Prix** : par **type de chambre** et par formule ; la nuit peut avoir un prix propre à la chambre.
- **Marge de ménage** : 30 min (réglable) entre deux séjours dans la même chambre.
- **V1 = demande à valider** par l'hôtel (pas de réservation instantanée). Une demande « nouvelle » ou « confirmée » **bloque** la chambre ; « refusée » ou « annulée » la libère.
- **Paiement** : au choix du client, en ligne ou en espèces sur place — **étape 5, pas avant**. Aucune norme fiscale pour l'instant (plus tard).
- **Contacts** : WhatsApp `0190825933` (lien `wa.me/2290190825933`), e-mail `hotelfemi@gmail.com`, position GPS `8.027064, 2.479835` (lien court Google Maps dans les réglages). L'adresse écrite reste à fournir.
- **Nom** : « Hotel Fêmi » (avec ê, comme le logo ; modifiable dans les réglages).
- Réponse à la carte : orthographe correcte du lieu : **« Mamelles »**.

## 3. Pile technique et commandes

Next.js 16 (App Router) · React 19 · Tailwind 4 · PostgreSQL via `pg` (SQL écrit à la main, pas d'ORM) · e-mails via `nodemailer` (SMTP) · hébergement visé : **Vercel** + base **Supabase** (ou tout Postgres).

```bash
npm install
cp .env.example .env.local      # puis remplir DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev                     # http://localhost:3000
npm run typecheck && npm run lint && npm run build
# Tests d'API (base VIDE, serveur de production lancé : npm run build && PORT=3200 npm start)
BOOKING_RATE_LIMIT=500 python3 tests/api-smoke.py     # 61 vérifications, tout doit passer
```
Variables : `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (créent le premier administrateur au premier démarrage), `SMTP_URL`/`MAIL_FROM` (facultatif), `BOOKING_RATE_LIMIT` (demandes par appareil et par heure, 10 par défaut). **Ne jamais écrire de secret dans le dépôt.**

## 4. Carte du code

| Fichier | Rôle |
| --- | --- |
| `src/lib/bootstrap.ts` | Schéma SQL (`CREATE TABLE IF NOT EXISTS`), réglages par défaut, 1er administrateur. Toute évolution de base = ajouter des `ALTER TABLE … ADD COLUMN IF NOT EXISTS` ici (jamais de suppression de données). |
| `src/lib/rooms.ts` | Types de chambres, chambres, photos, **créneaux** (`buildSlot`), **disponibilité** (`roomAvailability`), prix (`estimateTotal`). |
| `src/lib/requests.ts` | Création d'une demande (validation, anti-spam, verrou `pg_advisory_xact_lock`, e-mails, lien WhatsApp), changement de statut. |
| `src/lib/units.ts` | Formules, calcul du départ des formules à durée fixe (partagé avec le logiciel local). |
| `src/lib/time.ts` | Heure de l'hôtel (UTC+1). **Toutes les heures sont en « minutes locales »** (`minutesOf`) : ne jamais utiliser le fuseau du serveur (UTC sur Vercel). |
| `src/lib/auth.ts`, `ratelimit.ts`, `mail.ts`, `settings.ts`, `announcements.ts` | Sessions admin (cookie HttpOnly), limitation de débit, SMTP, réglages, annonces. |
| `src/app/api/public/**` | Routes publiques : `site`, `availability`, `requests`. |
| `src/app/api/admin/**` | Routes d'administration (session obligatoire, origine vérifiée). |
| `src/components/ui.tsx`, `icons.tsx`, `toast.tsx`, `src/app/globals.css` | Système de design (couleurs du logo : vert, or, terre). **Réutilisez-les** pour garder la cohérence. |

## 5. Règles de travail

1. **Un sujet à la fois, par ordre de priorité** (section « Plan de travail » de `HANDOFF-WEB.md` : P1 d'abord). Le propriétaire veut avancer pas à pas.
2. **Travaillez sur une branche** (`codex/<sujet>`), petits commits en français, **ne réécrivez jamais l'historique**. Ne fusionnez dans `main` que ce qui compile et passe les tests.
3. **Avant de livrer** : `npm run typecheck`, `npm run lint` (aucune nouvelle erreur), `npm run build`, et `tests/api-smoke.py`. Ajoutez des tests pour toute règle métier nouvelle (disponibilité, prix, statuts).
4. **À la fin de chaque session**, ajoutez une entrée **en haut** du journal de `HANDOFF-WEB.md` (date, auteur, ce qui est fait, ce qui reste, pièges rencontrés) et cochez les tâches. Ne supprimez jamais l'historique.
5. **Sécurité** : aucune clé ni mot de passe dans le code ; toute route d'administration passe par `adminGuard` ; toute donnée publique passe par un DTO sans champ interne (voir `publicRooms`, `publicSettings`) ; entrées validées côté serveur.
6. **Simplicité d'abord** : peu de champs, gros boutons, messages clairs en français, pas de jargon. Pensez téléphone (écran étroit) et connexion lente.
7. En cas de doute sur un choix métier, **notez la question dans `HANDOFF-WEB.md`** plutôt que d'inventer.

## 6. État (2026-12-14)

- ✅ **Serveur** complet et testé (61 vérifications d'API).
- ✅ **Page publique** (Codex) : une page, réservation en 3 étapes qui fonctionne de bout en bout. **À améliorer** : prix visibles dans « Chambres » et « Formules » (tarifs par type et par formule), vraies photos de chambres (déjà servies par `/api/rooms/[id]/photo` ; `GET /api/public/site` renvoie `rooms` avec `hasPhoto`, `rates`), retirer le texte destiné à l'administrateur, **pages légales** (confidentialité, conditions, mentions légales : liens du pied de page et du consentement), masquer/adapter le formulaire quand `settings.bookingOpen` est faux, carte intégrée.
- ✅ **Administration en ligne** (Claude, branche `claude/admin`) : connexion, Demandes (filtres, détail, appeler/WhatsApp/e-mail, confirmer/refuser/annuler avec message, reconfirmer), Chambres (ajout en série, photo, type, prix par formule, Disponible↔Occupée en un clic, Hors service, proposée en ligne ou non), Annonces, Réglages (contacts, formules, fermeture, horaires, marge de ménage, e-mail de test, mot de passe), déconnexion. Testée : 60 vérifications dans un vrai navigateur.
- ⏳ **Déploiement** (Vercel + Supabase), variables d'environnement, alertes e-mail (SMTP).
- ⏳ **Étape 3** synchronisation avec le logiciel local · **Étape 4** calendrier de disponibilités + annonces · **Étape 5** paiement en ligne + statistiques.

**Répartition** : éviter de modifier les mêmes fichiers en parallèle. Administration = `src/app/admin/**`, `src/components/admin/**`, `src/lib/admin-format.ts`. Page publique = `src/app/page.tsx` et ses composants. Logique serveur partagée (`src/lib/*`, `src/app/api/**`) : modification possible par chacun, mais **toujours avec un test** et une entrée dans le journal.
