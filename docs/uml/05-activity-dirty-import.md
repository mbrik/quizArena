# 5. Diagramme d'Activité — Validation & Import CSV/JSON « Sale »

```mermaid
flowchart TD
    Start(["Début: Enseignant téléverse ou colle CSV/JSON"]) --> ParseFormat{"Format syntaxiquement\nvalide ?"}

    ParseFormat -- Non --> Err400["Retourner HTTP 400\nFichier mal formé"]
    Err400 --> EndFail(["Afficher ErrorBanner dans le Studio"])

    ParseFormat -- Oui --> LoopStart["Pour chaque ligne / objet (rowNumber)"]
    LoopStart --> CheckPrompt{"Énoncé >= 5 car. ?"}
    CheckPrompt -- Non --> AddReason1["Ajouter motif: Énoncé invalide"]
    CheckPrompt -- Oui --> CheckOptions{"4 options non vides\net distinctes ?"}

    AddReason1 --> CheckOptions
    CheckOptions -- Non --> AddReason2["Ajouter motif: Options manquantes/dupliquées"]
    CheckOptions -- Oui --> CheckAnswer{"correctIndex dans [0..3]\net weight dans [1..20] ?"}

    AddReason2 --> CheckAnswer
    CheckAnswer -- Non --> AddReason3["Ajouter motif: Index ou pondération invalide"]
    CheckAnswer -- Oui --> CheckMedia{"imageUrl absente ou\nHTTPS externe valide ?"}

    AddReason3 --> CheckMedia
    CheckMedia -- Non --> AddReason4["Ajouter motif: URL média locale interdite"]
    CheckMedia -- Oui --> DecisionRow{"Des erreurs détectées\nsur cette ligne ?"}

    AddReason4 --> DecisionRow
    DecisionRow -- Oui --> PushRejected["Ajouter à rejectedRows[]\n(rowNumber, rawPreview, reasons[])"]
    DecisionRow -- Non --> PushValid["Ajouter à importedQuestions[]\n(persister / prévisualiser)"]

    PushRejected --> MoreRows{"Autre ligne ?"}
    PushValid --> MoreRows
    MoreRows -- Oui --> LoopStart
    MoreRows -- Non --> BuildReport["Construire DirtyImportReport\n(totalRows, importedCount, rejectedCount, rejectedRows)"]
    BuildReport --> DisplayUI(["Afficher les questions importées\n+ tableau détaillé des lignes rejetées"])
```
