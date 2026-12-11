# Hotel Fêmi — site de réservation en ligne

Site public de réservation + administration en ligne pour l'Hotel Fêmi (Savè, Bénin), relié au logiciel de gestion local.
Consignes pour les assistants de code : voir **[AGENTS.md](AGENTS.md)**. Avancement et décisions : **[HANDOFF-WEB.md](HANDOFF-WEB.md)**.

## Démarrer en local

1. Installer Node.js 20+ et PostgreSQL 14+ ; créer une base vide (ex. `hotel_web`).
2. `npm install`
3. Copier `.env.example` en `.env.local` et renseigner `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
4. `npm run dev` → http://localhost:3000 (les tables se créent toutes seules au premier appel).

## Mettre en ligne (Vercel + Supabase)

1. **Supabase** : créer un projet → *Connect* → copier l'adresse « **Transaction pooler** » (port 6543) : c'est `DATABASE_URL`.
2. **GitHub** : ce dépôt.
3. **Vercel** : *Add New → Project* → importer le dépôt → *Environment Variables* : `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (et, pour les alertes e-mail, `SMTP_URL` et `MAIL_FROM`) → *Deploy*.
4. Vérifier `https://<votre-site>/api/health` → `{"ok":true}`.
5. Se connecter à l'administration avec `ADMIN_EMAIL` / `ADMIN_PASSWORD`, puis **changer le mot de passe** (et retirer `ADMIN_PASSWORD` des variables Vercel).

Les mots de passe se saisissent **uniquement** dans Vercel / Supabase, jamais dans GitHub ni dans une conversation.

## Contenu

`src/lib` (logique métier), `src/app/api` (routes), `src/components` (interface), `tests/api-smoke.py` (tests d'API).
