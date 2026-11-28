# RepoReady

> "Know your code before you defend it."

RepoReady is an AI-powered project understanding and technical interview preparation platform. It analyzes your actual GitHub repository and prepares you to **defend that project** during a technical interview — architecture, data flow, authentication, API design, database structure, failure scenarios, and scaling.

**Core philosophy:** *Don't just prepare the user for an interview. Make the user understand the project they are going to defend.*

---

## Status

This repository is under active development.

- **Phase 1 (Foundation)** — completed. See [PROJECT_STATUS.md](./PROJECT_STATUS.md).
- Builds cleanly on the frontend and backend.
- See [PROJECT_STATUS.md](./PROJECT_STATUS.md) for the roadmap.

## Tech Stack

### Frontend
- React 19 + Vite + JavaScript (JSX)
- Tailwind CSS v4 (CSS-first configuration via `@tailwindcss/vite`)
- React Router v7 (code-split routes)
- Framer Motion (purposeful animation)
- Lucide React (icons)
- TanStack Query (server state)

### Backend
- Node.js + Express 5 + JavaScript
- MongoDB + Mongoose
- Zod (input validation)
- Passport (GitHub OAuth)

### AI (planned — Phase 4)
- Provider-independent `AIService → AIProvider` abstraction
- Planned providers: Gemini, Groq, OpenAI (never provider-coupled business logic)

## Getting Started

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)
- GitHub OAuth App credentials

### Installation

```bash
# 1. Install dependencies
cd frontend && npm install
cd ../backend && npm install

# 2. Configure environment variables
#    Backend: copy backend/.env.example -> backend/.env  (or root .env.example)
#    Frontend: copy frontend/.env.example -> frontend/.env
```

Required environment variables (see [`backend/.env.example`](./backend/.env.example) or root [`.env.example`](./.env.example)):

```
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=
MONGODB_URI=
SESSION_SECRET=
FRONTEND_URL=http://localhost:5173
```

A frontend-only variable for the API origin:

```
VITE_BACKEND_URL=http://localhost:5000
```

### Run development servers

```bash
# Terminal 1 — backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — frontend (http://localhost:5173)
cd frontend
npm run dev
```

### Builds

```bash
cd frontend && npm run build && npm run lint
# backend: no build step — runs directly with node (npm run start)
```

## Project Structure

```
RepoReady/
├── backend/
│   └── src/
│       ├── config/        # Passport / env configuration
│       ├── controllers/   # Thin request handlers
│       ├── middleware/    # Validation, error handling
│       ├── models/        # Mongoose schemas (User, Repository, ProjectAnalysis)
│       ├── routes/        # Express route definitions
│       ├── services/      # GitHub, analysis, AI providers
│       └── utils/         # AppError, shared helpers
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── ui/        # Design system primitives
│       │   ├── navbar/
│       │   ├── landing/
│       │   └── repository/
│       ├── layouts/       # MarketingLayout, AppLayout
│       ├── pages/         # Landing, Login, Dashboard, Repositories, Analysis
│       ├── routes/        # createBrowserRouter config (code-split)
│       ├── services/      # API client
│       ├── lib/           # QueryClient etc.
│       ├── mocks/         # Development-only mock data (never imported by services)
│       └── utils/
├── .env.example
├── ARCHITECTURE.md
└── PROJECT_STATUS.md
```

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — architecture and system boundaries
- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — progress, roadmap, decisions

## License

MIT