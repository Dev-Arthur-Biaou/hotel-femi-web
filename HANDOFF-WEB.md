# HANDOFF-WEB — Réservation en ligne, Hôtel Fêmi de Savè

> Fichier de suivi et de passation (Claude ↔ Codex/ChatGPT ↔ propriétaire) pour la partie **web** reliée au logiciel local.
> **À placer à la racine du futur dossier de l'application web.** Le logiciel local garde son propre `HANDOFF.md`.
>
> **Règles de travail (décidées par le propriétaire)**
> 1. Avancer **pas à pas**, par ordre : d'abord les tâches **importantes (P1)**, puis les **secondaires (P2)**, puis le reste (P3).
> 2. **Noter chaque avancée ici** (section 6) à la fin de chaque session, pour qu'un autre assistant puisse reprendre si le quota d'un outil se termine.
> 3. Ne jamais publier de secret (`.env`, mots de passe, clés API) ; ne jamais effacer le journal.
> 4. Livrer à chaque étape un paquet **testé** (ZIP) que le propriétaire peut réinstaller.

## 1. Objectif

- Un **site public de réservation** simple (clients) + une **administration en ligne** simple (hôtel) + le **logiciel local** existant, reliés par une **synchronisation toutes les 1 à 5 minutes**.
- Une **base de données en ligne (cloud)** garde les demandes du site tant que le logiciel local ne les a pas récupérées (le PC de l'hôtel peut être éteint).
- **Tout doit être configurable en quelques clics** : chambres, photos, types, prix, disponibilité, absences, annonces (fermeture, événements).
- Paiement au choix du client : **en ligne** ou **en espèces sur place** (étape 5).
- Normes fiscales : **plus tard**, pas maintenant.

## 2. Référence d'organisation : https://hotel-cloubou.vercel.app

Ce que Claude a pu observer (page publique seulement ; la partie administration n'est pas visible sans connexion, elle est décrite par le propriétaire) :

- **Une seule page** avec défilement et un menu d'ancres : L'hôtel · Nos chambres · Tarifs · Restauration · Accès & contact · **Réserver**. Pas de sous-sections.
- **Réservation en 3 étapes sur la même page** : 1) créneau (formule, date, heure, départ calculé) avec vérification des disponibilités ; 2) choix de la chambre ; 3) coordonnées (nombre de personnes, nom, téléphone, précisions).
- Champ piège anti-spam invisible (« Ne pas remplir »), case de consentement + liens **politique de confidentialité**, **conditions de réservation**, **mentions légales**.
- Après l'envoi : message « Demande envoyée » + bouton **WhatsApp** pour prévenir la réception. La réception confirme par téléphone/WhatsApp.
- Contact direct : WhatsApp, plan d'accès, lien Google Maps, questions fréquentes.
- Ce site loue **à l'heure, à la demi-journée ou à la nuit** (formules). *À confirmer pour Fêmi de Savè.*

Souhaits du propriétaire pour l'administration (d'après le site de référence) :
- Ajouter/configurer une chambre en quelques clics : **photo, type, prix, disponibilité, absence**.
- Pour une chambre existante : **un clic pour passer d'occupée à disponible** (et inversement).

## 3. Les chambres de l'hôtel (données du propriétaire)

- **3 types** : *ventilées*, *climatisées*, *simples*. Certaines chambres ont **clim + ventilateur**, d'autres un seul des deux.
- **Toutes** ont une douche interne avec sanitaires (lavabo, miroir, WC). Chambres « simples et bien stylées ».
- Les types, équipements, prix et photos doivent rester **modifiables par l'hôtel** (pas figés dans le code).

## 4. Architecture cible

| Élément | Choix proposé | Statut |
| --- | --- | --- |
| Site public + admin en ligne | Next.js hébergé sur Vercel | à valider (comptes ?) |
| Base cloud | Postgres hébergé (Supabase) : demandes, chambres, disponibilités, annonces, photos | à valider |
| Logiciel local | Existant (Next.js + PostgreSQL sur le PC) | en place |
| Synchronisation | Le **local appelle le cloud** (sortant uniquement) toutes les 1–5 min : récupère les demandes ; envoie chambres, tarifs, occupation, annonces. Le PC n'est jamais exposé sur Internet. | à concevoir (étape 3) |
| Conflits | Chaque donnée a une version/date ; règle à fixer (ex. dernière modification gagne, sauf occupation : le local fait foi) | à décider |
| Double réservation | Quota de chambres ouvertes à la réservation en ligne + confirmation manuelle en version 1 | à valider |

## 5. Plan de travail (ordre de priorité)

Légende : `[ ]` à faire · `[~]` en cours · `[x]` fait · 👤 propriétaire · 🤖 IA

### ÉTAPE 1 — Logiciel local : chambres et tarifs (P1) — *terminée côté code, à installer par le propriétaire*
- [x] 🤖 Données : types de chambres (nom, prix, description), chambres (numéro, type, équipements clim/ventilateur/TV, capacité, prix propre éventuel, photo, statut), liens séjour ↔ chambres
- [x] 🤖 Page **Chambres** : cartes avec photo, **statut en un clic** (Disponible / Occupée / Hors service), ajout rapide (une chambre ou une série), modification, types et tarifs
- [x] 🤖 Formulaire de séjour : **choisir les chambres disponibles** pour les dates, prix suggéré automatiquement, refus des doubles réservations
- [x] 🤖 Sauvegarde/restauration : inclure les nouvelles données
- [x] 🤖 Tests, ZIP de mise à jour, `HANDOFF.md` local mis à jour
- [ ] 👤 Réinstaller sur le PC, saisir les vraies chambres (types, photos, prix)

### ÉTAPE 1B — Logiciel local : formules de location (nuit, heure, demi-journée, 24 h, plusieurs jours) (P1) — *terminée côté code, à installer par le propriétaire*
Pourquoi : le logiciel local ne gère aujourd'hui que des **nuits** (dates ; total = nuits × chambres × prix) et sa disponibilité compare des **dates**. Le site de référence et le propriétaire veulent aussi **l'heure, la demi-journée, la journée de 24 h et plusieurs jours**.
Conception proposée (configurable) :
- Table `rate_plans` (formules) : nom, type d'unité (`nuit` / `heure` / `bloc` pour demi-journée / `jour24`), durée en heures pour les blocs, minimum, heures d'arrivée/départ par défaut ; prix par **type de chambre** pour chaque formule (matrice).
- Le séjour garde `nights` comme **nombre d'unités** + une colonne `unit` (« nuit(s) », « heure(s) », « demi-journée(s) », « jour(s) ») : totaux, documents et PDF restent corrects ; seuls les libellés changent.
- **Disponibilité sur date + heure** (début/fin réels) avec une **marge de ménage** configurable (ex. 30 min) : permet plusieurs séjours courts dans la même chambre le même jour, sans double réservation.
- Formulaire de séjour : on choisit **d'abord la formule**, puis les champs de date/heure s'adaptent (heure : date + heure d'arrivée + nombre d'heures ; nuit : dates ; etc.).
- Tableau de bord : les compteurs « nuits » ne doivent compter que les formules à la nuit.
- [x] 👤 Définitions confirmées le 2026-12-07 : demi-journée 6 h ; heure = prix manuel ; plusieurs jours = nuits × prix + réduction fidèle facultative ; ménage 30 min
- [x] 🤖 Données + migration automatique, disponibilité par date et heure avec marge de ménage, prix des formules par type de chambre, formulaire de séjour adapté, documents/PDF/listes/tableau de bord/export, tests, ZIP cumulatif `mise-a-jour-formules-hotel-femi.zip`
- [ ] 👤 Installer, saisir les prix (24 h, demi-journée, heure facultatif) et régler : demi-journée, ménage, réduction fidèle

### ÉTAPE 2 — Site public + demandes + alertes + liste des demandes en ligne (P1) — *en cours : page publique faite, administration à faire*
- [x] 🤖 Socle du projet web (Next.js 16 + Postgres `pg`), tables, initialisation automatique, premier administrateur via variables `ADMIN_EMAIL`/`ADMIN_PASSWORD`, sessions, limitation de débit, e-mails SMTP
- [x] 🤖 Serveur : chambres/types/photos, disponibilité avec formules et marge de ménage, demandes (anti-spam champ piège + limite par appareil, revérification sous verrou, e-mail d'alerte, lien WhatsApp), annonces, réglages — 18 routes API (publiques et administration), **typage vérifié, pas encore exécuté**
- [~] 🤖 Page publique : une page (hôtel, chambres, tarifs, réservation en 3 étapes, contact + carte ; pages légales à créer)
- [x] 🤖 Base cloud + enregistrement des demandes (statut : nouvelle / confirmée / refusée / annulée) — code écrit, à tester
- [~] 🤖 Alerte à l'hôtel (e-mail SMTP + lien WhatsApp) — code écrit ; l'e-mail demande un mot de passe d'application Gmail fourni par le propriétaire
- [~] 🤖 Administration en ligne : connexion, liste des demandes, confirmer/refuser et statut des chambres en un clic faits ; édition complète (photo, type, prix), annonces et réglages à faire
- [ ] 👤 Fournir : photos des chambres, textes, numéro WhatsApp, e-mail de l'hôtel, nom de domaine éventuel
- [ ] 👤 Créer/relier les comptes d'hébergement (Vercel, base cloud)

### ÉTAPE 3 — Synchronisation avec le logiciel local (P1)
- [ ] 🤖 Le local récupère les demandes confirmées toutes les 1–5 min et les transforme en séjours
- [ ] 🤖 Le local envoie au cloud chambres, tarifs, occupation, annonces
- [ ] 🤖 Reprise après coupure (file d'attente, pas de doublons)

### ÉTAPE 4 — Calendrier de disponibilités et annonces (P2)
- [ ] 🤖 Calendrier visible sur le site (libre/occupé par chambre ou par type)
- [ ] 🤖 Annonces : hôtel fermé, événements en cours ou à venir (configurables en ligne ou depuis le local)

### ÉTAPE 5 — Paiement en ligne et statistiques (P3)
- [ ] 🤖 Choix du client : payer en ligne (Mobile Money / carte via un agrégateur) ou payer en espèces sur place
- [ ] 🤖 Statistiques : occupation, revenus, annulations, origine des réservations

### Plus tard
- [ ] Normes fiscales ; multi-langues (anglais) ; réservations à l'heure/demi-journée si souhaité ; intégration de plateformes tierces

## 6. Décisions et questions ouvertes

**Décisions** : plan en 5 étapes validé ; chambres et tarifs d'abord dans le logiciel local ; demandes du site stockées dans une base cloud en attendant la synchro ; synchro 1–5 min ; paiement en ligne ou espèces au choix du client ; tout configurable.

**Réponses du propriétaire (2026-12-07)**
1. Formules de location : **nuit, heure, demi-journée, journée entière de 24 h, plusieurs jours**.
2. Contact pour le site : WhatsApp **0190825933** ; e-mail **hotelfemi@gmail.com** ; position Google Maps : lien court `https://maps.app.goo.gl/QVrFtnGUKzrfthYn9` qui pointe vers les coordonnées **8.027064, 2.479835** (à confirmer avec le propriétaire ; l'adresse écrite en toutes lettres reste à fournir).
3. Nom officiel : **« Hotel Femi »** (le logiciel affiche « Hotel Fêmi » avec accent comme le logo ; à confirmer).
4. **Comptes Vercel et base de données en ligne déjà disponibles.**

**Questions ouvertes (à confirmer avec le propriétaire)**
5. Réservation immédiate ou **demande à valider** (recommandé en V1) ?
6. Nombre total de chambres et répartition par type ?
7. ~~Demi-journée~~ → **6 h** (réglable). 8. ~~Heure~~ → **prix réglé à la main** à chaque location. 9. ~~Plusieurs jours~~ → **nuits × prix**, réduction « client fidèle » facultative. 10. ~~Marge de ménage~~ → **30 min** (réglable).
11. Accent : garder « Hotel Fêmi » (comme le logo) ou « Hotel Femi » ? (non tranché ; le logiciel garde l'accent)

## 7. Journal (le plus récent en haut — ne jamais effacer)

- **2026-12-14 — Claude (branche `claude/admin`)** : **administration en ligne terminée et testée**. Pages : connexion (`/admin/connexion`, renvoi automatique si la session expire), **Demandes** (filtres Nouvelles/Confirmées/Refusées/Annulées/Toutes avec compteurs, rafraîchissement automatique toutes les 45 s, détail complet, Appeler / WhatsApp / E-mail, Confirmer, Refuser ou Annuler avec message au client, « Confirmer finalement » avec revérification des chambres), **Chambres** (reprise de la page du logiciel local : ajout en série `101-110`, photo réduite dans le navigateur, type, prix par formule dans « Types et tarifs », Disponible↔Occupée en un clic, Hors service, « Proposée sur le site »), **Annonces** (types Fermeture/Événement/Information, dates, activer/désactiver, supprimer), **Réglages** (réservations ouvertes/fermées + message, formules autorisées, horaires, durée de la demi-journée, marge de ménage, coordonnées et GPS, **e-mail de test**, mot de passe), pastille de nouvelles demandes, déconnexion.
  Code : `src/app/admin/**` (route `(panel)` + `connexion`), `src/components/admin/{admin-shell,login-form,request-card}.tsx`, `src/lib/admin-format.ts`, route `POST /api/admin/test-mail`, `src/lib/client.ts` (redirection 401 vers `/admin/connexion`).
  **Vérifié** : `tsc` OK, `eslint src` sans erreur, `build` OK, **60/60 vérifications dans un vrai navigateur** (connexion refusée/acceptée, 4 demandes d'exemple, confirmer, refuser avec note, reconfirmer, chambres occupée/hors service/en ligne, ajout `401-403`, photo enregistrée et visible côté public, prix 24 h d'un type, annonces créées/affichées sur le site/désactivées/supprimées, réglages et fermeture des réservations (403 côté public), e-mail de test, changement de mot de passe, mobile 390 px sans débordement, déconnexion), aucune erreur dans la console. Tests ajoutés : `tests/seed-demo.py`, `tests/admin-browser.js`, `tests/README.md`.
  **Limites connues** : un seul compte administrateur (pas de gestion d'utilisateurs) ; les photos sont stockées dans la base (≈ 100 à 600 Ko chacune) ; les demandes « nouvelle » bloquent la chambre sans expiration automatique ; l'alerte e-mail reste « non envoyée » tant que `SMTP_URL` n'est pas défini sur Vercel ; `npx eslint .` (racine) signale des fichiers générés dans `.next` quand un build existe : utiliser `npx eslint src`.
  **Reste (P1)** : page publique (prix, photos, pages légales, état fermé — voir `AGENTS.md` §6), puis déploiement Vercel + base en ligne, alertes e-mail ; ensuite étapes 3, 4, 5.

- **2026-12-13 — Claude (revue du dépôt après le travail de Codex)** : branche `codex/page-publique-animee` (2 commits de Codex : page publique, puis administration). Vérifié : `tsc` OK, `eslint` sans erreur, `build` OK, **61/61 tests d'API**, mobile sans débordement, aucune erreur dans la console.
  **Fait par Codex et testé dans un navigateur** : page publique d'une page (accueil, annonce, types de chambres, formules, contact, pied de page) ; **réservation en 3 étapes qui fonctionne de bout en bout** (créneau → chambres libres avec total estimé → coordonnées + consentement → « Demande envoyée » + bouton WhatsApp ; la demande arrive bien en base) ; administration minimale (connexion, 3 compteurs, tableau des demandes avec Confirmer/Refuser, chambres avec Libérer/Occuper/Hors service).
  **Manques constatés — page publique** : (1) **aucun prix affiché** avant la recherche (sections Chambres et Formules sans tarifs alors que l'API les fournit) ; (2) les cartes « Chambres » montrent des **types** avec le logo en fond, pas de vraies photos de chambres ; (3) un texte destiné à l'administrateur (« les photos peuvent être ajoutées depuis l'administration ») est visible par le public ; (4) liens **Politique de confidentialité / Conditions / Mentions légales : pages inexistantes** (le consentement renvoie vers rien) ; (5) `bookingOpen` ignoré : le formulaire reste affiché quand les réservations sont fermées (le serveur refuse proprement) ; (6) pas de carte intégrée (simple lien).
  **Manques constatés — administration** : pas de bouton **Se déconnecter** ni de changement de mot de passe ; demandes : pas de détail (e-mail, message, total, formule), pas de filtre par statut, pas de motif de refus, statuts bruts (« nouvelle », « 2 nuit », `demi_journee`) ; chambres : **pas d'ajout, ni modification, ni photo, ni type, ni prix** ; pas de gestion des **annonces** ni des **réglages** (contacts, formules autorisées, fermeture) ; code écrit en **lignes très denses dans un seul fichier de 25 lignes** → à découper en composants lisibles (modèle : `src/app/(app)/chambres/page.tsx` du logiciel local).
  **Correction côté Claude** : `tests/api-smoke.py` avait une ligne d'identifiants par défaut cassée (erreur introduite par moi) → corrigée. Rappel : ces tests **changent le mot de passe de l'administrateur** : à lancer sur une base vide.
  **Répartition proposée** : Claude → administration complète (P1-a) ; Codex → page publique (tarifs visibles, vraies photos, pages légales, état fermé) ; puis tests navigateur et déploiement. Travailler sur des branches séparées (`claude/admin`, `codex/public`) pour éviter les conflits.

- **2026-12-12 — Codex (suite)** : ajout de `/admin`, interface de réception mobile : connexion avec session existante, compteur des nouvelles demandes, liste clients/créneaux/chambres avec **confirmer/refuser**, et cartes des chambres avec bascule **Libérer / Occuper / Hors service**. Elle appelle exclusivement les routes d'administration déjà protégées par session. Les écrans de création/modification complète des chambres, photos, tarifs, types, annonces et réglages restent le prochain sous-jalon P1. Vérifié : `npm run typecheck`, `npm run lint` et `npm run build -- --webpack` réussissent.

- **2026-12-12 — Codex** : première interface publique réalisée dans `src/app/page.tsx` : page unique responsive (accueil, chambres, formules, réservation en trois étapes, contact/carte), décor animé léger et respect de `prefers-reduced-motion`. Les visuels temporaires reprennent volontairement le logo existant, sans inventer de photos de chambres : les vraies photos devront être chargées depuis l'administration quand le propriétaire les fournira. Le formulaire est relié aux routes existantes : recherche de disponibilité réelle, choix de chambres, création sécurisée de demande avec consentement et lien WhatsApp après l'envoi. Aucun secret ajouté.
  Vérifications locales : `npm run typecheck` et `npm run lint` réussissent ; `npm run build -- --webpack` réussit. Le build Turbopack standard reste empêché dans cet environnement Windows par un cache de jonction verrouillé, sans erreur applicative ; `next.config.ts` utilise désormais un dossier de sortie isolé `.next-hotel-femi`. Reste P1 : interface d'administration, pages légales, tests navigateur et test API sur une base Postgres vide avant déploiement.

- **2026-12-11 — Claude** : préparation du **dépôt GitHub** `hotel-femi-web` pour que Codex puisse reprendre : `AGENTS.md` (consignes que Codex lit automatiquement), `README.md`, `.env.example`, `.gitignore`, `tests/api-smoke.py`. **Premier test d'exécution du serveur : 61/61 vérifications d'API passent** (santé, réglages publics sans champ interne, connexion admin HttpOnly + refus d'origine étrangère, types/chambres/photos, disponibilités par formule, demandes avec anti-spam, verrou anti-double réservation, marge de ménage, confirmer/refuser/libérer, hors service, annonces, réservations fermées, formules désactivées, mot de passe, limitation des essais). Correctifs faits pendant les tests : cookie `Secure` selon `x-forwarded-proto` (HTTPS sur Vercel, HTTP en local) ; limite de demandes réglable (`BOOKING_RATE_LIMIT`, 10/h par défaut).
  **Toujours à faire (P1)** : page publique, interface d'administration, tests navigateur, déploiement. Rien de l'interface n'existe encore (la page d'accueil est provisoire).

- **2026-12-09 — Claude** : début de l'étape 2 (projet `hotel-femi-web`). Écrit et typé (pas encore exécuté) : `src/lib/{db,bootstrap,auth,ratelimit,mail,settings,rooms,requests,announcements,types,time,units}.ts` et 18 routes `src/app/api/**`. Données : `room_types`, `rooms`, `occupancy_blocks` (réservé à la synchro de l'étape 3), `booking_requests` + `request_rooms`, `announcements`, `settings`, `admin_users`/`admin_sessions`, `rate_limits`. Les heures sont en **minutes locales (UTC+1)** pour éviter les erreurs de fuseau sur le serveur (UTC). Règle de disponibilité identique au logiciel local (formules + marge de ménage) ; une demande « nouvelle » ou « confirmée » bloque la chambre.
  Reste : page publique, interface d'administration, tests (API + navigateur), guide de déploiement Vercel + base en ligne, ZIP.
  À fournir par le propriétaire : photos et textes, adresse en toutes lettres, mot de passe d'application Gmail (pour les alertes e-mail), et créer lui-même les variables dans Vercel (jamais dans une conversation).

- **2026-12-07 (suite) — Claude** : **Étape 1B terminée côté code et testée** (détails dans le journal de `HANDOFF.md` local). Les formules et la disponibilité par créneau existent maintenant dans le logiciel local : le site web devra reprendre **les mêmes 4 formules, les mêmes prix par type de chambre, la même marge de ménage et la même règle de chevauchement** (fonction de référence : `roomAvailability` dans `src/lib/rooms.ts`, formules dans `src/lib/units.ts`).
  Contrat de données utile à l'étape 3 : `stays.unit` + `stays.nights` (= unités) ; `room_types.price_day / price_half_day / price_hour` ; `settings.half_day_hours`, `cleaning_buffer_minutes`, `loyalty_discount_percent`. Le départ des formules à durée fixe est **toujours recalculé côté serveur**.
  Prochaine étape : le propriétaire installe le paquet et saisit ses prix ; ensuite **ÉTAPE 2** (projet web : Vercel + base en ligne déjà disponibles).

- **2026-12-07 — Claude** : le propriétaire a répondu aux 4 questions (voir section 6). **Conséquence importante** : les formules à l'heure / demi-journée / 24 h exigent une extension du logiciel local (disponibilité par date+heure, unités de facturation, configuration des formules) → ajout d'une **ÉTAPE 1B** avant le projet web. L'étape 1 (chambres) reste valable et compatible (aucune donnée à refaire).
  Le lien Google Maps court se résout vers les coordonnées 8.027064, 2.479835. Vercel et la base en ligne sont déjà disponibles côté propriétaire.
  Rappel de la règle de mémoire : en session « Projet », les notes de mémoire sont écrites sous `/projects/<id>/` (copie du dossier hôtel créée).

- **2026-12-02 (suite) — Claude** : **Étape 1 terminée côté code et testée** (voir le journal de `HANDOFF.md` local pour le détail : 51 tests d'API, 15 tests navigateur, mise à niveau d'une base existante). Paquet : `mise-a-jour-chambres-hotel-femi.zip`.
  Prochaine étape : le propriétaire installe le paquet et saisit ses vraies chambres (3 types, prix, photos). **Ensuite : ÉTAPE 2** (projet web). Avant de coder : confirmer les questions ouvertes (section 6), surtout formules à l'heure ou non, WhatsApp/e-mail de l'hôtel, nom officiel, comptes Vercel et base cloud.
  Pour l'étape 3, prévoir dans le local : identifiant public stable par chambre/type (aujourd'hui les `id` sont locaux), champ de version ou de date de modification, et les photos à envoyer en fichiers séparés (pas dans les listes).

- **2026-12-02 — Claude** : création de ce fichier. Lecture de la page publique de la référence (observations en section 2). Audit du logiciel local pour l'étape 1 : il n'a **aucune table de chambres** (la chambre est un simple texte libre `room_label` sur le séjour ; total = nuits × nb de chambres × prix par nuit) et **aucun contrôle de double réservation**.
  Choix de conception pour l'étape 1 (changements minimaux, compatibles avec l'existant) : nouvelles tables `room_types`, `rooms`, `stay_rooms` ; `room_label`, `room_count` et `nightly_rate` du séjour restent remplis automatiquement (documents et PDF inchangés) ; prix modifiable à la main ; si les chambres choisies n'ont pas le même prix, le formulaire propose le prix moyen et le signale.
