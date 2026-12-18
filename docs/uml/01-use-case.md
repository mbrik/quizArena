# 1. Diagramme de Cas d'Utilisation (Use Case) — QuizArena

```mermaid
flowchart LR
    Teacher(["Enseignant"])
    Student(["Étudiant"])
    OpenTDB(["API Externe: Open Trivia DB"])
    Cloudinary(["Service Externe: Cloudinary"])

    subgraph QuizArena["Système QuizArena (Projet 8)"]
        UC_Auth(["S'authentifier / Connexion Démo JWT"])
        UC_CreateQuiz(["Créer & publier un Quiz pondéré"])
        UC_DirtyImport(["Importer CSV/JSON sale + Rapport rejets"])
        UC_OpenTDB(["Importer des questions depuis OpenTDB"])
        UC_Media(["Attacher une URL média HTTPS"])
        UC_Browse(["Consulter les quiz publiés"])
        UC_StartAttempt(["Démarrer une tentative chronométrée"])
        UC_SubmitAttempt(["Soumettre ses réponses avant échéance"])
        UC_Leaderboard(["Consulter le classement pondéré"])
    end

    Teacher --> UC_Auth
    Teacher --> UC_CreateQuiz
    Teacher --> UC_DirtyImport
    Teacher --> UC_OpenTDB
    Teacher --> UC_Media
    Teacher --> UC_Leaderboard

    Student --> UC_Auth
    Student --> UC_Browse
    Student --> UC_StartAttempt
    Student --> UC_SubmitAttempt
    Student --> UC_Leaderboard

    UC_OpenTDB -.->|"<<include>> HTTP GET timeout 8s"| OpenTDB
    UC_Media -.->|"<<extend>> URL HTTPS externe"| Cloudinary
    UC_SubmitAttempt -.->|"<<include>> Calcul score serveur"| UC_Leaderboard
```
