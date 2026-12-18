# Guide de Déploiement — 100 % Free Tier (Sans Carte Bancaire)

Ce guide décrit le déploiement complet de **QuizArena** sur des plateformes gratuites sans carte bancaire, conformément aux contraintes du cahier des charges `Projets GL 2026 V2.pdf`.

---

## 1. Topologie de Déploiement

```text
Navigateur (Étudiant / Enseignant)
        │ HTTPS (SPA statique + CDN)
        ▼
Vercel / Cloudflare Pages / Firebase Hosting   (Frontend React/Vite)
        │ HTTPS REST JSON (+ JWT Bearer)
        ▼
Render Web Service (Free Tier, Python 3.12)    (Backend FastAPI)
   ├──▶ Neon ou Supabase (PostgreSQL Free Tier, TLS sslmode=require)
   ├──▶ Open Trivia DB (https://opentdb.com/api.php — lecture externe avec timeout + cache)
   └──▶ Cloudinary (URLs HTTPS externes pour les images — jamais de disque éphémère Render)
```

> **Note Redis :** Redis n'est **pas** requis par la spécification et n'est pas déployé dans le socle gratuit de base. Un cache applicatif borné en mémoire (TTL 5 min) ou une table cache PostgreSQL suffit largement pour OpenTDB.

---

## 2. Base de Données PostgreSQL (Neon ou Supabase)

### Option A — Neon (Recommandé pour FastAPI)
1. Créer un compte gratuit sur [neon.tech](https://neon.tech) (sans carte).
2. Créer un projet `quizarena-prod` (région EU-Central recommandée).
3. Copier la chaîne de connexion **Pooled connection** (`postgresql://...?sslmode=require`).

### Option B — Supabase
1. Créer un projet sur [supabase.com](https://supabase.com).
2. Récupérer l'URI PostgreSQL dans *Project Settings -> Database -> Connection string (Transaction Pooler)*.

---

## 3. Backend FastAPI sur Render (Free Tier)

1. Créer un **Web Service** sur [render.com](https://render.com) connecté au dépôt `mbrik/quizArena`.
2. Configurer le service :
   - **Root Directory :** `backend`
   - **Runtime :** `Python 3`
   - **Build Command :** `pip install -r requirements.txt`
   - **Start Command :** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path :** `/health`
3. Définir les variables d'environnement dans l'onglet **Environment** de Render (ne jamais commiter ces valeurs) :

| Variable | Exemple / Description |
| :--- | :--- |
| `APP_ENV` | `production` |
| `DATABASE_URL` | `postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require` |
| `JWT_SECRET_KEY` | Clé aléatoire 256 bits (`python -c "import secrets; print(secrets.token_urlsafe(32))"`) |
| `JWT_ALGORITHM` | `HS256` |
| `JWT_EXPIRE_MINUTES` | `60` |
| `CORS_ORIGINS` | `https://quizarena-app.vercel.app` (URL exacte du frontend déployé) |
| `OPENTDB_TIMEOUT_SECONDS` | `8` |
| `OPENTDB_CACHE_TTL_SECONDS` | `300` |

### Gestion du Cold-Start (~15 min d'inactivité -> ~30 s de réveil)
- Le frontend sonde `GET /health` au chargement et déclenche `ColdStartBanner` si la réponse dépasse `VITE_COLD_START_THRESHOLD_MS` (2500 ms).
- Le client HTTP (`src/lib/api.ts`) applique un timeout de 35 s pour laisser le conteneur Render finir son démarrage sans afficher d'erreur prématurée.

### Règle Médias (Disque Éphémère)
- Le système de fichiers Render Free est **éphémère** (effacé à chaque redémarrage/déploiement).
- Aucun fichier image ne doit être sauvegardé sur disque côté backend. Seules les URLs HTTPS externes (ex. **Cloudinary** unsigned upload preset) sont acceptées et persistées en base.

---

## 4. Frontend React/Vite (Vercel, Cloudflare Pages ou Firebase Hosting)

### Option A — Vercel (Recommandé)
1. Importer le dépôt `mbrik/quizArena` sur [vercel.com](https://vercel.com).
2. Paramètres du projet :
   - **Root Directory :** `frontend`
   - **Framework Preset :** `Vite`
   - **Build Command :** `npm run build`
   - **Output Directory :** `dist`
3. Ajouter `frontend/vercel.json` (si besoin pour le routing SPA) :
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```
4. Variables d'environnement Vercel :

| Variable | Valeur |
| :--- | :--- |
| `VITE_API_BASE_URL` | `https://quizarena-api.onrender.com` |
| `VITE_USE_MOCK` | `false` |
| `VITE_COLD_START_THRESHOLD_MS` | `2500` |

### Option B — Cloudflare Pages
- **Root directory :** `frontend`
- **Build command :** `npm run build`
- **Build output directory :** `dist`
- SPA fallback géré nativement lorsqu'il n'y a pas de `404.html` personnalisé.

---

## 5. Checklist de Vérification Post-Déploiement

- [ ] `GET https://<render-url>/health` retourne `200 OK` avec `"status": "ok"`.
- [ ] `https://<render-url>/docs` affiche la documentation Swagger OpenAPI.
- [ ] `https://<frontend-url>` charge sans erreur console ni écran blanc.
- [ ] Connexion avec les deux comptes démo (Enseignant & Étudiant) opérationnelle.
- [ ] Vérifier dans DevTools -> Network que `POST /api/v1/quizzes/{id}/attempts` ne renvoie **aucun** champ `correct_option_id` / `is_correct`.
- [ ] Vérifier que la bannière de réveil Render s'affiche proprement après une période d'inactivité.
- [ ] Vérifier que le badge GitHub Actions CI est vert sur `main`.
