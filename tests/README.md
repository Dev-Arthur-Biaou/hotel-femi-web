# Tests

Tous les tests se lancent contre un site **de test** (base vide), jamais contre le vrai site.

1. Démarrer le site : `npm run build && PORT=3310 npm start` (avec `.env.local` : `DATABASE_URL` d'une base de test, `ADMIN_EMAIL=admin@hotelfemi.test`, `ADMIN_PASSWORD=Admin2026secret`, `BOOKING_RATE_LIMIT=500`).
2. **API** (61 vérifications, base vide) : `BASE_URL=http://127.0.0.1:3310 python3 tests/api-smoke.py` — ⚠ change le mot de passe de l'administrateur.
3. **Données d'exemple** (base vide) : `python3 tests/seed-demo.py`
4. **Administration dans un navigateur** (60 vérifications, après `seed-demo.py`, mot de passe d'origine) :
   dans un dossier à part : `npm i puppeteer-core @sparticuz/chromium`, puis copier `admin-browser.js` à côté et lancer `BASE_URL=http://127.0.0.1:3310 node admin-browser.js`.
   Il faut aussi une image `/tmp/room_test.jpg` (n'importe quelle photo JPG).

Pour rejouer un test, recréer une base vide : les tests supposent un état de départ propre.
