# Architecture Decision Records (ADR) — QuizArena

Ce document consigne les décisions d'architecture majeures du projet **QuizArena (Projet 8)**.

---

## ADR-001 : Contrôle Anti-Triche, Horloge Serveur & Concurrence sur les Tentatives

- **Statut :** Accepté
- **Contexte :** Dans une plateforme d'évaluations chronométrées, un étudiant peut manipuler l'horloge de son navigateur, inspecter les réponses réseau dans DevTools, ou cliquer plusieurs fois simultanément sur « Soumettre » pour tenter un double enregistrement ou contourner la limite de temps.
- **Décision :**
  1. **Aucune clé de réponse côté client :** Le DTO `ArenaQuestion` renvoyé au démarrage d'une tentative (`POST /api/v1/quizzes/{id}/attempts`) ne contient jamais `correct_option_id` ni `is_correct`. La correction est exclusivement exécutée côté serveur lors du `submit`.
  2. **Échéance imposée côté serveur :** À la création d'une tentative, le serveur persiste `started_at = NOW() AT TIME ZONE 'UTC'` et `expires_at = started_at + duration_seconds`. Le frontend reçoit `serverTimeUtc` et `expiresAt` uniquement pour afficher un compte à rebours synchronisé (compensant la dérive d'horloge locale).
  3. **Tolérance réseau bornée + verrouillage transactionnel :** Lors du `POST /api/v1/attempts/{attemptId}/submit`, le backend utilise une transaction PostgreSQL avec verrouillage de ligne (`SELECT ... FOR UPDATE`) sur `attempts` :
     - Si `status != 'IN_PROGRESS'` -> rejet immédiat `409 Conflict` (empêche toute double soumission concurrente).
     - Si `NOW() > expires_at + grace_window (ex: 3s)` -> la tentative est marquée `EXPIRED` et la soumission tardive est refusée (`409 Conflict`) ou auto-clôturée selon la politique choisie.
- **Conséquences :**
  - Protection forte contre la triche client et les conditions de course.
  - Le frontend doit gérer gracieusement le code `409 Conflict` et désactiver le bouton de soumission en cours d'envoi.

---

## ADR-002 : Résilience de l'API Externe (Open Trivia DB) & Indexation SQL du Classement

- **Statut :** Accepté
- **Contexte :** L'import de questions depuis `opentdb.com` dépend d'un service tiers gratuit sujet à des latences, des limites de débit (`rate limit` 1 req / 5s) ou des indisponibilités. Par ailleurs, le classement pondéré peut vite devenir lent si les agrégations/tris scannent toute la table `attempts`.
- **Décision :**
  1. **Proxy Backend + Timeout strict + Cache TTL :** Le frontend n'appelle jamais `opentdb.com` directement. Le backend applique un timeout HTTP strict (`8s`), normalise le décodage HTML des questions, met en cache les résultats par clé `(category, difficulty, amount)` (TTL 300s en mémoire bornée ou table PostgreSQL — sans dépendance Redis obligatoire) et renvoie `503 Service Unavailable` avec un message exploitable en cas de panne.
  2. **Fallback UX :** En cas d'indisponibilité d'OpenTDB, le frontend affiche `ErrorBanner` sans planter la page et propose l'import local CSV/JSON ou la saisie manuelle.
  3. **Index SQL dédiés :**
     ```sql
     -- Accélère le classement pondéré par quiz (score DESC, durée ASC)
     CREATE INDEX idx_attempts_leaderboard
       ON attempts (quiz_id, status, weighted_score DESC, duration_seconds ASC)
       WHERE status = 'SUBMITTED';

     -- Accélère la vérification des tentatives d'un étudiant sur un quiz
     CREATE INDEX idx_attempts_user_quiz
       ON attempts (user_id, quiz_id, started_at DESC);

     -- Accélère la récupération des questions d'un quiz
     CREATE INDEX idx_questions_quiz_id
       ON questions (quiz_id);
     ```
- **Conséquences :**
  - Temps de réponse stable sur `/leaderboard` même sous charge.
  - Aucune panne externe ne provoque d'écran blanc ni de crash backend.

---

## ADR-003 : RBAC, Politique Médias (Disque Éphémère) & Contraintes 100 % Free Tier

- **Statut :** Accepté
- **Contexte :** Le projet doit fonctionner sur un hébergement 100 % gratuit sans carte bancaire (Vercel/Cloudflare Pages + Render Free + Neon/Supabase). Render Free efface son disque local à chaque redémarrage et met en veille l'API après ~15 min d'inactivité.
- **Décision :**
  1. **RBAC strict côté backend & gardes UI côté frontend :** Deux rôles (`teacher`, `student`) encodés dans un JWT signé (`HS256`) avec dépendance FastAPI `require_role("teacher")` sur toutes les routes de création/modification/import. Les gardes React (`RequireRole`) améliorent l'UX mais ne remplacent jamais le contrôle serveur.
  2. **Zéro stockage fichier sur disque backend :** Les images de quiz/questions sont stockées via **Cloudinary** (plan gratuit) ou URLs HTTPS externes validées (`^https://`). Les chemins relatifs locaux sont rejetés lors de la création et de l'import CSV/JSON.
  3. **UX Cold-Start dédiée :** Le client API surveille la latence de chaque requête ; au-delà de 2,5 s, `ColdStartBanner` informe l'utilisateur du réveil de Render (~30 s) et affiche un compteur de progression.
  4. **Mode Mock découplé (`VITE_USE_MOCK`) :** Permet au membre Frontend de développer, démontrer et tester l'ensemble des parcours utilisateur en parallèle de l'avancement du Backend.
- **Conséquences :**
  - Déploiement durable à coût 0 € sans perte de médias.
  - Développement parallèle fluide au sein d'une équipe de 3 étudiants sur 4 semaines.
