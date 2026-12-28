# CreditSetu

An explainable, AI-assisted credit-readiness platform for underserved Indian MSMEs — built for **MITS ACM CodeNite 2027 (Problem Statement 17)**.

> **Status:** Repository Foundation Stage. No financial eligibility logic, scheme rules, mock financial calculations, or remote database migrations have been implemented yet.

## Objectives

CreditSetu helps small businesses:
- Understand government loan scheme eligibility.
- Identify reasons for potential loan application rejection.
- Verify informal cash flows using operational evidence.
- Calculate financial readiness using `EMI`, `DSCR`, and `FOIR`.
- Receive actionable credit-readiness recommendations.
- Generate consent-based bank appraisal dossiers.

## Architectural Principle

```mermaid
flowchart LR
    U[MSME User] --> B[BHASHINI Voice / Form]
    B --> G1[Gemini Transcript Structuring]
    G1 --> P[Pydantic v2 Validation]
    P --> D[Deterministic Python Engines & Policies]
    D --> G2[Gemini Plain-Language Explanation]
    G2 --> R[Readiness Report & Consent-Based Dossier]
```

- **Deterministic Python modules** (`backend/app/engines/`, `backend/app/policies/`) execute all financial mathematics (`EMI`, `DSCR`, `FOIR`), statutory eligibility checks, and cash-flow triangulation. Every module must be unit-tested.
- **Google Gemini** is strictly limited to transcript structuring and natural-language explanations. It must **never** calculate loan metrics or determine financial eligibility.

See [docs/architecture.md](docs/architecture.md) for module responsibilities.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, JavaScript, Tailwind CSS v4 |
| Backend | Python 3.12, FastAPI, Uvicorn, Pydantic v2 |
| Database & Auth (planned) | Supabase PostgreSQL, Supabase Auth (JWT) |
| AI (planned) | Google Gemini (explanations & transcript structuring only) |
| Voice (planned) | BHASHINI |
| Testing | Pytest (backend), Vitest + React Testing Library (frontend) |

## Repository Structure

```text
CreditSetu/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── styles/
│   │   ├── test/
│   │   ├── App.jsx
│   │   ├── App.test.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── policies/
│   │   ├── schemas/
│   │   ├── engines/
│   │   ├── services/
│   │   ├── api/
│   │   │   └── v1/
│   │   └── main.py
│   ├── data/
│   ├── tests/
│   ├── pyproject.toml
│   └── requirements.txt
├── supabase/
│   └── migrations/
├── docs/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   └── pull_request_template.md
├── .gitignore
├── .env.example
└── README.md
```

## Prerequisites

- **Node.js** (LTS or current) and **npm**
- **Python 3.12**
- **Git** (optional for local repo initialization)

## Environment Configuration

Copy the template before configuring local overrides (never commit `.env` files):

```bash
cp .env.example .env
```

For frontend-only overrides, place `VITE_*` variables in `frontend/.env.local`. Only `VITE_`-prefixed variables are exposed to the browser bundle; never put service role keys, database URLs, or API secrets in `VITE_*` variables.

## Local Setup & Running

Frontend and backend are independently runnable.

### 1. Backend (FastAPI)

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate        # macOS / Linux
# .venv\Scripts\Activate.ps1     # Windows PowerShell

python -m pip install --upgrade pip
pip install -r requirements.txt

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Verify the health endpoint:

```bash
curl http://localhost:8000/api/v1/health
```

Interactive OpenAPI docs are available at `http://localhost:8000/api/v1/docs`.

### 2. Frontend (React + Vite + Tailwind CSS)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Click **Check API Health** to confirm connectivity with `GET /api/v1/health`.

## Running Tests

### Backend (Pytest)

```bash
cd backend
source .venv/bin/activate
pytest
```

### Frontend (Vitest)

```bash
cd frontend
npm test
```

## Engineering Rules

- Never hardcode API keys, passwords, or Supabase secrets.
- Never commit `.env` files.
- Never introduce mock financial calculations or invent government scheme rules.
- Keep all financial math and eligibility checks in deterministic, unit-tested Python modules.
- Do not apply remote database migrations without explicit review.
