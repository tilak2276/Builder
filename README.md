# BuilderAI — Full-Stack AI Website Builder

Prompt-to-React website builder with **real-time Server-Sent Events (SSE)**, **Babel AST validation & AI self-healing**, **version history with visual line diffs & transactional rollback**, **Light / Dark theme switching**, **GitHub OAuth & Resend password resets**, **rate limiting & telemetry**, and **one-click Vite ZIP export**.

---

## Architecture

```mermaid
flowchart LR
    Client["React + Vite Client\n(Sandpack Live Preview)"] -->|REST + Cookie Auth| API["Express 5 API\n(Helmet, Zod, Rate Limit)"]
    Client <-->|"SSE /api/projects/:id/stream"| EventBus["In-Memory Event Bus\n& Abort Registry"]
    API --> Mongo[("MongoDB\n(Projects, Versions, Logs)")]
    API --> AI["OpenRouter LLM Pipeline\n(Plan → Parallel Codegen)"]
    AI --> Validator["Code Validator\n(JSX Fixer + @babel/parser AST)"]
    Validator -->|"Syntax Error"| SelfHeal["Self-Healing Repair Loop\n(up to 2 attempts)"]
    SelfHeal --> Validator
    AI --> EventBus
```

---

## Key Engineering Features

- **AST-Validated Code Generation & Self-Healing**
  Every generated and revised JS/JSX file is checked by `@babel/parser`. When a syntax error is detected, the exact Babel error message, line/column, and snippet are fed back to the LLM for targeted auto-repair before persisting.
- **Real-Time SSE Streaming & Cancellation**
  Build progress (`plan`, `file_start`, `file_repair`, `file_complete`, `done`, `failed`, `cancelled`) streams over Server-Sent Events with graceful polling fallback and an `AbortController`-backed **Cancel** endpoint.
- **Version History, Diff Viewer & One-Click Rollback**
  Initial builds, chat revisions, and rollbacks create immutable `ProjectVersion` snapshots (capped at 25 per project). Users can inspect structured per-file `+`/`-` line diffs and restore any snapshot in one click.
- **Authentication & Security**
  - `helmet` security headers, disabled `x-powered-by`, strict CORS allowlist, `HttpOnly` JWT cookies.
  - **GitHub OAuth** sign-in (CSRF `state` cookie + verified-email linking) alongside email/password auth.
  - **Forgot / Reset password** via **Resend** (SHA-256 hashed 15-minute one-time tokens + `passwordChangedAt` session revocation to invalidate old cookies after reset).
  - `zod` request validation (including safe file-path checks), ObjectId validation, atomic manual-save conflict locking, and startup stale-job recovery.
  - `express-rate-limit` protecting auth routes and hourly per-user AI quotas.
  - `GenerationLog` telemetry tracking model, status, latency, token usage, syntax errors found/fixed, and repair attempts — surfaced in the **Metrics** modal.
- **Drafting Studio UI**
  - Persistent **Light / Dark mode switcher** across Home, Builder, Auth, modals, and Sandpack chrome.
  - Circular avatar **ProfileMenu** (with GitHub avatar support and sign-out), looping integrated pipeline stage on Home, and interactive Blueprint ↔ Rendered split-reveal showcase on Auth.
- **Runnable Vite Export**
  Exports a standalone React + Vite project ZIP (including auto-detected npm dependencies and a setup `README.md`).
- **Automated Testing & CI**
  Unit tests built with Node's native `node:test` runner and a GitHub Actions workflow (`.github/workflows/ci.yml`) covering server tests, client tests, lint, and production build.

---

## Engineering Challenges Solved

### JSX Void-Element Regex Corrupting Arrow Functions (`=>` → `= />`)
A naive regex (`/<input(\s[^>]*?)?(?<!/)>/gi`) stopped at the first `>` inside JSX prop expressions such as `onChange={(e) => setEmail(e.target.value)}`, rewriting valid arrow functions into `onChange={(e) = /> ...}` and risking false matches on uppercase components like `<Link>`.

**Fix:** Replaced it with a JSX-aware scanner (`selfCloseVoidElements` in `server/services/codeValidator.js`) that tracks `{...}` brace depth, quoted strings, template literals, and comments, restricts matching to lowercase HTML void elements, and paired it with `@babel/parser` AST validation + automated self-healing retries.

---

## Local Setup

### 1. Server
```bash
cd server
cp .env.example .env   # Fill in MONGODB_URI, JWT_SECRET, OPENROUTER_API_KEY, OPENROUTER_MODEL
npm install
npm run dev
```

### 2. Client
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Running Tests & Checks

```bash
# Server unit tests
npm --prefix server test

# Client unit tests, lint, and production build
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
```

---

## Key API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` / `/login` / `/logout` | Cookie-based auth (rate-limited + Zod validated) |
| `POST` | `/api/auth/forgot-password` / `/reset-password` | Resend one-time reset token flow + session revocation |
| `GET` | `/api/auth/github` / `/github/callback` | GitHub OAuth 2.0 sign-in (CSRF `state` + verified email) |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/usage` | Per-user AI telemetry summary & recent logs |
| `POST` | `/api/projects` | Start background AI website generation |
| `GET` | `/api/projects/:id/stream` | SSE stream for live generation & self-healing events |
| `POST` | `/api/projects/:id/cancel` | Abort an in-flight generation/revision |
| `POST` | `/api/projects/:id/chat` | Apply targeted diff revision + AST validation |
| `GET` | `/api/projects/:id/versions` | List saved version snapshots |
| `GET` | `/api/projects/:id/versions/:version/diff` | Per-file structured line diff |
| `POST` | `/api/projects/:id/versions/:version/rollback` | Restore a previous snapshot |
| `POST` | `/api/projects/:id/publish` | Mark project as publicly viewable |
