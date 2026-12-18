# Workflow Git, Branches, PR Reviews & Kanban — QuizArena

## 1. Stratégie de Branches

- `main` : branche protégée, toujours déployable, validée par GitHub Actions CI (`backend` + `frontend`). **Aucun push direct sur `main`** après l'initialisation du socle.
- `feat/<scope>-<description>` : nouvelle fonctionnalité (ex. `feat/frontend-timed-arena`, `feat/backend-dirty-csv-import`).
- `fix/<scope>-<description>` : correction de bug (ex. `fix/arena-timer-clock-skew`).
- `docs/<description>` : documentation, UML, ADRs, comptes-rendus de sprint.
- `chore/<description>` : outillage, CI/CD, dépendances, Docker.

## 2. Convention de Commits (Conventional Commits)

Format : `<type>(<scope>): <message concis>`

Exemples :
- `feat(frontend): add dirty CSV import rejected-rows report`
- `feat(backend): enforce server-side deadline with row lock`
- `fix(ci): pin ruff and black versions in backend requirements`
- `docs(uml): add attempt state machine and deployment diagrams`

## 3. Flux de Pull Request (PR) & Code Review

1. Créer sa branche depuis `main` à jour :
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/frontend-leaderboard-filter
   ```
2. Vérifier localement avant de pousser :
   - Backend : `ruff check .`, `black --check .`, `pytest -v`
   - Frontend : `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build`
3. Ouvrir une **Pull Request** vers `main` en renseignant :
   - Lien vers la carte Kanban (`Closes #<issue>`).
   - Résumé des changements + capture d'écran si UI modifiée.
   - Cas limites testés (400/401/403/404/409, erreur réseau, etc.).
4. **Règle de validation :**
   - Tous les checks GitHub Actions (`Backend` et `Frontend`) doivent être **verts**.
   - Au moins **1 approbation (Review)** d'un autre membre de l'équipe avant le **Squash and Merge**.

## 4. Organisation du Tableau Kanban (GitHub Projects)

Structure recommandée des colonnes sur `https://github.com/users/mbrik/projects/1` :

1. **Backlog** — User stories découpées et priorisées (`P0` MVP, `P1` Important, `P2` Bonus).
2. **Sprint Ready** — Tâches engagées pour le sprint actif avec assignation claire.
3. **In Progress** — Maximum 2 cartes actives par étudiant (WIP limit).
4. **In Review (PR)** — PR ouverte en attente de review / CI.
5. **Done** — Fusionnée sur `main` et vérifiée sur l'environnement déployé.

### Labels recommandés
- `area:frontend`, `area:backend`, `area:devops`, `area:docs`
- `sprint-1`, `sprint-2`
- `bug`, `security`, `anti-cheat`
