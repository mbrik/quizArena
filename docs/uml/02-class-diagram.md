# 2. Diagramme de Classes — QuizArena

```mermaid
classDiagram
    class User {
        +UUID id
        +String email
        +String passwordHash
        +String fullName
        +UserRole role
        +DateTime createdAt
        +authenticate(password) bool
    }

    class Quiz {
        +UUID id
        +UUID createdById
        +String title
        +String description
        +String category
        +Int durationSeconds
        +String coverImageUrl
        +Boolean isPublished
        +DateTime createdAt
        +totalPoints() Int
    }

    class Question {
        +UUID id
        +UUID quizId
        +String prompt
        +Int weight
        +String imageUrl
        +Int position
    }

    class QuestionOption {
        +UUID id
        +UUID questionId
        +String label
        +Boolean isCorrect
    }

    class Attempt {
        +UUID id
        +UUID quizId
        +UUID studentId
        +AttemptStatus status
        +DateTime startedAt
        +DateTime expiresAt
        +DateTime submittedAt
        +Int weightedScore
        +Int maxPoints
        +Int durationSeconds
        +isExpired(serverNow) Boolean
    }

    class AttemptAnswer {
        +UUID id
        +UUID attemptId
        +UUID questionId
        +UUID selectedOptionId
        +Boolean isCorrectSnapshot
        +Int pointsAwarded
    }

    class ImportReport {
        +String sourceFormat
        +Int totalRows
        +Int importedCount
        +Int rejectedCount
        +List~RejectedRow~ rejectedRows
    }

    class RejectedRow {
        +Int rowNumber
        +String rawPreview
        +List~String~ reasons
    }

    User "1" --> "0..*" Quiz : creates
    User "1" --> "0..*" Attempt : takes
    Quiz "1" *-- "1..*" Question : contains
    Question "1" *-- "4" QuestionOption : offers
    Quiz "1" --> "0..*" Attempt : tracks
    Attempt "1" *-- "0..*" AttemptAnswer : records
    Question "1" <-- "0..*" AttemptAnswer : answers
    ImportReport "1" *-- "0..*" RejectedRow : details
```
