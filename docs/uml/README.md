# Diagrammes UML — QuizArena (6 Diagrammes Requis)

Tous les diagrammes ci-dessous sont rédigés en **Mermaid** pour un rendu natif sur GitHub, versionnés avec le code et facilement maintenables via Pull Requests.

| # | Diagramme UML | Fichier | Focus QuizArena |
| :---: | :--- | :--- | :--- |
| 1 | **Diagramme de Cas d'Utilisation** | [01-use-case.md](01-use-case.md) | Acteurs Enseignant, Étudiant, OpenTDB, Cloudinary |
| 2 | **Diagramme de Classes** | [02-class-diagram.md](02-class-diagram.md) | Modèle domaine (`User`, `Quiz`, `Question`, `Attempt`, `Leaderboard`) |
| 3 | **Diagramme de Séquence** | [03-sequence-attempt-timer.md](03-sequence-attempt-timer.md) | Démarrage/Soumission de tentative & chronomètre anti-triche côté serveur |
| 4 | **Diagramme d'États-Transitions** | [04-state-attempt.md](04-state-attempt.md) | Cycle de vie d'une `Attempt` (`IN_PROGRESS`, `SUBMITTED`, `EXPIRED`) |
| 5 | **Diagramme d'Activité** | [05-activity-dirty-import.md](05-activity-dirty-import.md) | Validation & import CSV/JSON « sale » avec rapport de lignes rejetées |
| 6 | **Diagramme de Déploiement** | [06-deployment.md](06-deployment.md) | Architecture 100 % Free Tier (Vercel/CF/Firebase -> Render -> Neon/Supabase + APIs) |
