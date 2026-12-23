# QuizArena — Plateforme d'Évaluations Chronométrées & Classements

[![QuizArena CI](https://github.com/mbrik/quizArena/actions/workflows/ci.yml/badge.svg)](https://github.com/mbrik/quizArena/actions/workflows/ci.yml)
![Stack](https://img.shields.io/badge/Frontend-React%20%2B%20Vite%20%2B%20TS%20%2B%20Tailwind-38bdf8)
![Backend](https://img.shields.io/badge/Backend-FastAPI%20%2B%20PostgreSQL-059669)
![Budget](https://img.shields.io/badge/Hosting-100%25%20Free%20Tier-f59e0b)

> **Projet 8 — Génie Logiciel 2026 (`Projets GL 2026 V2.pdf`)**  
> Durée : 4 semaines (2 sprints de 2 semaines) · Équipe de 4 étudiants · Hébergement 100 % gratuit (sans carte bancaire).

---

## 1. Équipe & Rôles

| Membre | Rôle principal | Compte GitHub |
| :--- | :--- | :--- |
| **Étudiant 1** | Frontend Architect & DevOps / CI-CD | `@mbrik` |
| **Étudiant 2** | Backend Lead (FastAPI, Auth RBAC, Anti-triche & Timer) | `@teammate-2` |
| **Étudiant 3** | Data & Integrations (PostgreSQL, Import CSV/JSON, OpenTDB, Tests) | `@teammate-3` |
| **Étudiant 4 — Younes-RG** | Frontend Developer (React, TypeScript, UI/UX, Intégration API & Tests Frontend) | `@Younes-RG` |

---

## 2. Liens Live & Gestion de Projet (À compléter au déploiement)

| Ressource | URL |
| :--- | :--- |
| **Application Web (Frontend — Vercel / Cloudflare Pages / Firebase)** | `https://quizarena-app.vercel.app` *(placeholder)* |
| **API Backend (Render Free Tier)** | `https://quizarena-api.onrender.com` *(placeholder)* |
| **Documentation OpenAPI / Swagger** | `https://quizarena-api.onrender.com/docs` *(placeholder)* |
| **Health Check (Render & Cold-Start Probe)** | `https://quizarena-api.onrender.com/health` *(placeholder)* |
| **Tableau Kanban (GitHub Projects)** | `https://github.com/users/mbrik/projects/1` *(placeholder)* |

> **Note Cold-Start (Render Free Tier) :** L'instance backend gratuite se met en veille après ~15 minutes d'inactivité et met ~30 secondes à se réveiller. L'interface Frontend sonde `/health` au démarrage et affiche une bannière claire de réveil serveur si une requête dépasse 2,5 s.

---

## 3. Comptes de Démonstration (Évaluation & Jury)

La page `/login` inclut deux boutons de **remplissage rapide** (un clic) pour tester les rôles :

| Rôle | Email | Mot de passe (démo) | Périmètre |
| :--- | :--- | :--- | :--- |
| **Enseignant** | `prof.demo@quizarena.edu` | `DemoTeacher2026!` | Création de quiz, pondération, import CSV/JSON & rapport d'erreurs, import OpenTDB |
| **Étudiant** | `etudiant.demo@quizarena.edu` | `DemoStudent2026!` | Arène chronométrée (sans clés de réponse exposées), soumission, classement pondéré |

*(En production, assurez-vous que ces comptes sont seedés via un script idempotent côté backend et qu'aucun secret de production n'est commité dans Git.)*

---

## 4. Architecture & Livrables Documentation (`/docs`)

| Livrable | Fichier |
| :--- | :--- |
| **6 Diagrammes UML (Mermaid)** | [docs/uml/README.md](docs/uml/README.md) |
| **Architecture Decision Records (ADRs)** | [docs/ADR.md](docs/ADR.md) |
| **Guide de Déploiement Free Tier** | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| **Workflow Git, Branches & PR Reviews** | [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) |
| **Suivi Sprint 1** | [docs/SPRINT_1.md](docs/SPRINT_1.md) |
| **Suivi Sprint 2 & Changement de Cap** | [docs/SPRINT_2.md](docs/SPRINT_2.md) |

---

## 5. Installation & Lancement Local

### Prérequis
- **Node.js 20+** & **npm 10+**
- **Python 3.11+**
- *(Optionnel)* **Docker Desktop** pour le stack complet local (`docker compose up --build`)

### 5.1 Variables d'environnement
Copiez le modèle sans jamais commiter `.env` :
```bash
cp .env.example .env
cp .env.example frontend/.env
cp .env.example backend/.env
```

### 5.2 Frontend (React + Vite + TypeScript + Tailwind)
```bash
cd frontend
npm ci
npm run dev
```
- Ouvrir `http://localhost:5173`.
- Par défaut `VITE_USE_MOCK=true` permet de tester immédiatement tous les écrans (Auth démo, Studio Quiz, Import CSV/JSON sale + rejets, OpenTDB + panne simulée, Arène chronométrée, Classement pondéré, bascule FR/AR RTL).
- Cliquez sur le badge **Mode Mock / Mode Live API** dans la barre de navigation ou définissez `VITE_USE_MOCK=false` pour basculer vers le backend FastAPI.

### 5.3 Backend (FastAPI Stub & Contrats)
```bash
cd backend
python -m venv .venv
# Windows PowerShell : .\.venv\Scripts\Activate.ps1
# Linux / macOS      : source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
- Swagger interactif : `http://localhost:8000/docs`
- Health check : `http://localhost:8000/health`

### 5.4 Stack Docker Local (Bonus)
```bash
docker compose up --build
```
- Frontend (Nginx) : `http://localhost:3000`
- Backend (FastAPI) : `http://localhost:8000/docs`
- PostgreSQL 16 : `localhost:5432`

---

## 6. Vérifications Qualité & CI

Les mêmes commandes sont exécutées automatiquement dans [`.github/workflows/ci.yml`](.github/workflows/ci.yml) sur chaque `push` et `pull_request` vers `main` :

```bash
# Backend
cd backend
ruff check .
black --check .
pytest -v

# Frontend
cd frontend
npm run lint
npm run format:check
npm run typecheck
npm run build
```
