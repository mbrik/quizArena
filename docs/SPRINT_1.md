# Sprint 1 — Socle Architecture, Auth RBAC, Studio Quiz & CI/CD (Semaines 1–2)

- **Période :** Semaine 1 à Semaine 2 (14 jours)
- **Lien Kanban Sprint 1 :** `https://github.com/users/mbrik/projects/1` *(filtrer par `sprint-1`)*
- **Objectif du Sprint :** Mettre en place l'infrastructure complète (repo, CI/CD, déploiement free-tier initial), la conception UML/ADR, l'authentification RBAC, et les premières vues fonctionnelles QuizArena (en mode Mock puis branchées sur l'API).

---

## 1. Backlog Engagé & Répartition

| ID | Tâche / User Story | Propriétaire | Statut |
| :--- | :--- | :--- | :--- |
| `S1-01` | Initialiser monorepo (`frontend/`, `backend/`, `docs/`), `.env.example`, `.gitignore` | Étudiant 1 (FE/DevOps) | Done |
| `S1-02` | Pipeline GitHub Actions CI (`ruff`, `black`, `pytest`, `eslint`, `prettier`, `vite build`) | Étudiant 1 (FE/DevOps) | Done |
| `S1-03` | Starter React + Vite + TS + Tailwind (`api.ts` mock/live, ColdStartBanner, ErrorBoundary, RTL) | Étudiant 1 (FE/DevOps) | Done |
| `S1-04` | Modélisation PostgreSQL (Users, Quizzes, Questions, Attempts, Answers) + Migrations | Étudiant 3 (Data) | In Progress |
| `S1-05` | Auth JWT + RBAC (`teacher`/`student`) + comptes démo seedés | Étudiant 2 (Backend) | In Progress |
| `S1-06` | CRUD Quiz & Questions pondérées + validation URLs médias HTTPS | Étudiant 2 (Backend) | Sprint Ready |
| `S1-07` | Rédaction des 6 diagrammes UML (Mermaid) & ADRs initiaux | Toute l'équipe | Done |

---
### Évolution de l'équipe

L'équipe accueille un quatrième membre, **Younes-RG**, en tant que développeur Frontend.

Ses responsabilités principales sont :

- Développement et amélioration des interfaces React et TypeScript.
- Collaboration avec le responsable Frontend sur les fonctionnalités et l'expérience utilisateur.
- Préparation de l'intégration avec l'API Backend en respectant les contrats de données.
- Maintien de la compatibilité entre les modes Mock et Live API.
- Validation des interfaces et tests Frontend.

Les responsabilités et les contributions réalisées avant son arrivée restent inchangées.


## 2. Revue de Sprint & Démo (Fin Semaine 2)

- **Démo réalisée :**
  - Connexion Enseignant / Étudiant avec remplissage rapide des comptes démo.
  - Navigation protégée par rôle (`RequireAuth`, `RequireRole`), bascule FR/AR RTL.
  - Studio Quiz avec aperçu du rapport de rejets CSV/JSON (mode Mock) et `/health` opérationnel sur FastAPI.
  - Pipeline CI vert sur chaque PR.
- **Indicateurs :**
  - PRs fusionnées : *(à compléter)*
  - Couverture tests backend : *(à compléter)*

---

## 3. Changement de Cap et Leçons Apprises *(Section Obligatoire)*

### Obstacles rencontrés
1. **Dépendance bloquante Frontend <-> Backend :** Attendre les endpoints d'authentification et de quiz pour bâtir les écrans ralentissait l'équipe Frontend dès la semaine 1.
2. **Cold-start Render Free Tier (~30s) :** Les premiers tests d'intégration après inactivité provoquaient des timeouts perçus comme des bugs réseau.

### Décisions d'adaptation (Changement de Cap pour le Sprint 2)
- **Contrat API figé + Mode Mock (`VITE_USE_MOCK`) :** Adoption d'une couche `src/lib/api.ts` typée permettant de développer et tester l'UI en parallèle tout en gardant un basculement en un clic vers l'API Live.
- **Bannière Cold-Start + Probe `/health` :** Ajout d'un ping proactif au démarrage et d'un seuil d'alerte à 2,5 s pour rassurer les utilisateurs et le jury lors des démonstrations.

### Leçons apprises
- Figer les DTOs TypeScript / Pydantic tôt évite les incohérences de nommage lors de l'intégration.
- Exécuter les linters (`ruff`, `black`, `eslint`, `prettier`) dans la CI dès le jour 1 empêche l'accumulation de dette de formatage en fin de projet.
