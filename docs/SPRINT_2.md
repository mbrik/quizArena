# Sprint 2 — Import Tolérant aux Erreurs, Arène Anti-Triche, Classement & Production (Semaines 3–4)

- **Période :** Semaine 3 à Semaine 4 (14 jours)
- **Lien Kanban Sprint 2 :** `https://github.com/users/mbrik/projects/1` *(filtrer par `sprint-2`)*
- **Objectif du Sprint :** Finaliser l'intégration Frontend <-> Backend en production (Vercel + Render + Neon/Supabase), livrer le moteur d'import CSV/JSON + OpenTDB résilient, l'arène chronométrée sécurisée côté serveur, le classement pondéré indexé et les tests de bout en bout.

---

## 1. Backlog Engagé & Répartition

| ID | Tâche / User Story | Propriétaire | Statut |
| :--- | :--- | :--- | :--- |
| `S2-01` | Endpoint import CSV/JSON « sale » avec rapport structuré des lignes rejetées | Étudiant 3 (Data) | Sprint Ready |
| `S2-02` | Proxy Open Trivia DB (`opentdb.com`) avec timeout 8s, cache TTL et fallback 503 | Étudiant 3 (Data) | Sprint Ready |
| `S2-03` | Démarrage/Soumission de tentative (`SELECT ... FOR UPDATE`, horloge serveur, anti-409) | Étudiant 2 (Backend) | Sprint Ready |
| `S2-04` | Classement pondéré + départage par durée + index SQL composite | Étudiant 2 & 3 | Sprint Ready |
| `S2-05` | Intégration Live API Frontend (`VITE_USE_MOCK=false`) + tests 400/401/403/404/409/503 | Étudiant 1 & Étudiant 4 (Frontend) | Sprint Ready |
| `S2-06` | Déploiement production (Vercel + Render + Neon) + vérification médias Cloudinary | Étudiant 1 (FE/DevOps) | Sprint Ready |
| `S2-07` | Recette finale jury, capture des preuves CI/CD & mise à jour finale `README.md` | Toute l'équipe | Backlog |
| `S2-08` | Finalisation des interfaces Frontend et amélioration de l'expérience utilisateur (responsive, FR/AR, RTL) | Étudiant 1 & Étudiant 4 (Frontend) | Backlog |
| `S2-09` | Harmonisation des contrats API TypeScript/Pydantic et maintien de la compatibilité Mock/Live | Étudiant 4 (Frontend), en collaboration avec l'équipe Backend | Backlog |
| `S2-10` | Validation des formulaires, gestion des états de chargement, erreurs HTTP et états vides | Étudiant 1 & Étudiant 4 (Frontend) | Backlog |
| `S2-11` | Tests fonctionnels Frontend et vérification des parcours Enseignant/Étudiant | Étudiant 1 & Étudiant 4 (Frontend) | Backlog |

---

## 2. Critères d'Acceptation (Definition of Done — Livraison Finale)

- [ ] Aucune clé de réponse exposée dans le payload réseau de l'arène chronométrée.
- [ ] Double soumission ou soumission hors délai bloquée par le serveur (`409 Conflict`).
- [ ] Import d'un fichier CSV/JSON contenant des lignes corrompues : les lignes valides sont importées, les lignes invalides sont listées avec numéro de ligne et motif précis.
- [ ] Panne simulée d'Open Trivia DB gérée sans écran blanc avec message explicite.
- [ ] Classement pondéré exact et départagé par durée de complétion.
- [ ] CI verte sur `main`, zéro secret dans Git, liens live vérifiés dans `README.md`.
- [ ] Interfaces Frontend responsives et cohérentes sur ordinateur, tablette et mobile.
- [ ] Parcours Enseignant et Étudiant fonctionnels et validés.
- [ ] Contrats API cohérents entre les types TypeScript et les schémas Pydantic.
- [ ] Gestion explicite des états de chargement, des erreurs et des données vides.
- [ ] Compatibilité FR/AR et RTL vérifiée.
- [ ] Vérifications Frontend réussies : lint, format, typecheck et build.

---

## 3. Changement de Cap et Leçons Apprises *(Section Obligatoire — À finaliser en fin de Sprint 2)*

### Ajustements effectués en cours de Sprint 2
- **Simplification du cache OpenTDB :** Plutôt que d'introduire Redis (hors contraintes essentielles et complexe sur les offres gratuites sans carte), nous avons maintenu un cache TTL borné côté backend + indexation PostgreSQL pour le classement (voir `ADR-002`).
- **Priorisation de la robustesse UX :** Les cas limites HTTP (`401`, `403`, `404`, `409`, `503`) et la gestion du cold-start Render ont été priorisés avant les améliorations cosmétiques secondaires.

### Bilan & Leçons Apprises pour de futurs projets
1. *(À compléter avec l'équipe après la démo finale : temps réel vs estimé, points forts de la collaboration PR, et pistes d'évolution comme les WebSockets temps réel ou l'export PDF des résultats.)*
