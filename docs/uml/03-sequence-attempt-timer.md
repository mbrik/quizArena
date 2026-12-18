# 3. Diagramme de Séquence — Démarrage, Chronomètre Anti-Triche & Soumission

```mermaid
sequenceDiagram
    autonumber
    actor Student as Étudiant (React UI)
    participant API as Backend FastAPI (Render)
    participant DB as PostgreSQL (Neon/Supabase)

    Student->>API: POST /api/v1/quizzes/{quizId}/attempts (JWT)
    API->>DB: SELECT quiz + questions + options
    DB-->>API: Quiz & Questions (avec is_correct)
    API->>API: Calculer started_at = UTC NOW(), expires_at = started_at + duration
    API->>DB: INSERT INTO attempts (status='IN_PROGRESS', started_at, expires_at)
    DB-->>API: attempt_id
    API->>API: Supprimer is_correct / correct_option_id (ArenaQuestion DTO)
    API-->>Student: 201 Created { attemptId, serverTimeUtc, expiresAt, questions[] }

    Note over Student: Le client calcule clockOffset = serverTimeUtc - Date.now()<br/>Aucune bonne réponse présente dans le navigateur

    Student->>Student: Répond aux questions avant expiresAt (auto-submit à 00:00)
    Student->>API: POST /api/v1/attempts/{attemptId}/submit { answers }

    API->>DB: BEGIN; SELECT * FROM attempts WHERE id = attemptId FOR UPDATE
    DB-->>API: Attempt verrouillée

    alt Tentative déjà clôturée (status != IN_PROGRESS)
        API->>DB: ROLLBACK
        API-->>Student: 409 Conflict (Double soumission rejetée)
    else Horloge serveur > expires_at + tolérance (3s)
        API->>DB: UPDATE attempts SET status='EXPIRED' ; COMMIT
        API-->>Student: 409 Conflict (Délai serveur dépassé)
    else Soumission valide dans le temps imparti
        API->>DB: SELECT questions & correct options pour quizId
        API->>API: Calculer weighted_score et duration_seconds côté serveur
        API->>DB: INSERT attempt_answers ; UPDATE attempts SET status='SUBMITTED', weighted_score ; COMMIT
        API-->>Student: 200 OK { earnedPoints, maxPoints, percentage, durationSeconds }
    end
```
