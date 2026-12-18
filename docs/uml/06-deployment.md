# 6. Diagramme de Déploiement — Architecture 100 % Free Tier

```mermaid
flowchart LR
    subgraph ClientNode["Poste Utilisateur (Navigateur Web)"]
        Browser["SPA React + Vite + TypeScript + Tailwind\n(ColdStartBanner, ErrorBoundary, RTL FR/AR)"]
    end

    subgraph FrontendHosting["CDN Statique Gratuit (Vercel / Cloudflare Pages / Firebase)"]
        StaticSite["Build Vite /dist\nHTTPS + SPA Rewrite"]
    end

    subgraph BackendHosting["Render Web Service (Free Tier · Python 3.12)"]
        FastAPI["FastAPI + Uvicorn\n(/health, /docs, /api/v1/*)\nCache TTL mémoire OpenTDB"]
    end

    subgraph ManagedDB["Base de Données Gratuite (Neon / Supabase)"]
        Postgres[("PostgreSQL 16\nTLS sslmode=require\nIndex Leaderboard & Row Locks")]
    end

    subgraph ExternalServices["Services Externes (HTTPS)"]
        OpenTDB["Open Trivia DB\n(opentdb.com/api.php)\nTimeout 8s + Fallback 503"]
        Cloudinary["Cloudinary / CDN Images\n(Stockage médias persistant)"]
    end

    subgraph CICD["GitHub Actions (CI/CD)"]
        GHA["ci.yml sur push/PR main\nRuff + Black + Pytest\nESLint + Prettier + Vite Build"]
    end

    Browser -- "1. Charge SPA (HTTPS)" --> StaticSite
    Browser -- "2. API REST JSON + JWT" --> FastAPI
    Browser -- "3. Affiche images externes (HTTPS)" --> Cloudinary
    FastAPI -- "4. SQL / Transactions" --> Postgres
    FastAPI -- "5. Import questions (GET)" --> OpenTDB
    GHA -. "Vérifie qualité & build" .-> StaticSite
    GHA -. "Vérifie lint & tests" .-> FastAPI
```
