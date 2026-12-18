# 4. Diagramme d'États-Transitions — Cycle de Vie d'une Tentative (`Attempt`)

```mermaid
stateDiagram-v2
    [*] --> CREATED : POST /quizzes/{id}/attempts

    CREATED --> IN_PROGRESS : Horodatage UTC started_at & expires_at persistés

    IN_PROGRESS --> SUBMITTED : POST /submit avant expires_at\n(verrou FOR UPDATE + calcul score serveur)
    IN_PROGRESS --> EXPIRED_AUTO_SUBMITTED : Expiration atteinte -> soumission automatique dans la fenêtre de grâce
    IN_PROGRESS --> EXPIRED : Horloge serveur > expires_at + grâce\n(soumission tardive -> HTTP 409)
    IN_PROGRESS --> ABANDONED : Session quittée sans soumission avant expiration

    SUBMITTED --> [*] : Classée dans le Leaderboard
    EXPIRED_AUTO_SUBMITTED --> [*] : Classée avec réponses reçues
    EXPIRED --> [*] : Clôturée (score non validé ou 0)
    ABANDONED --> [*] : Clôturée
```
