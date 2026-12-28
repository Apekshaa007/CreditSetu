# CreditSetu Architecture Overview

## Purpose

CreditSetu (MITS ACM CodeNite 2027, Problem Statement 17) is an explainable, AI-assisted credit-readiness platform for underserved Indian MSMEs.

## Core Architectural Principle: Deterministic Core, AI at the Edges

```text
User Input (Voice / Form / Documents)
            │
            ▼
   BHASHINI (Speech I/O) ──► Google Gemini (Transcript Structuring)
                                         │
                                         ▼ (strict Pydantic v2 validation)
                        ┌───────────────────────────────────┐
                        │   Deterministic Python Backend    │
                        │  • policies/  (verified rules)    │
                        │  • engines/   (EMI, DSCR, FOIR,   │
                        │    cash-flow triangulation)       │
                        └───────────────────────────────────┘
                                         │
                                         ▼ (structured, auditable facts)
                     Google Gemini (Natural-Language Explanation)
                                         │
                                         ▼
              Consent-Based Bank Appraisal Dossier & Action Plan
```

1. **Deterministic Computation Only for Decisions & Math**
   - All financial mathematics (`EMI`, `DSCR`, `FOIR`), statutory government scheme eligibility checks, and operational cash-flow triangulation must execute in deterministic, unit-tested Python modules under `backend/app/engines/` and `backend/app/policies/`.
   - No scheme criteria may be invented; policy definitions must cite authoritative primary sources.
2. **Strict AI Boundary**
   - Google Gemini may **only** assist with structuring unstructured transcripts/inputs into candidate schemas and generating natural-language explanations of deterministic outputs.
   - Gemini must **never** calculate financial metrics or determine loan/scheme eligibility.
3. **Consent & Security**
   - Authentication will use Supabase Auth with JWT verification.
   - Database persistence will use Supabase PostgreSQL with migrations managed under `supabase/migrations/`.
   - Secrets are loaded strictly from environment variables and never committed.

## Backend Module Responsibilities

| Directory | Responsibility |
| --- | --- |
| `app/core/` | Environment settings (`config.py`), centralized exception handlers (`exceptions.py`), and future auth/security helpers |
| `app/schemas/` | Pydantic v2 request/response contracts |
| `app/policies/` | Verified government loan scheme eligibility rules (to be added with source citations) |
| `app/engines/` | Deterministic financial calculators (EMI, DSCR, FOIR) and cash-flow triangulation |
| `app/services/` | External integration adapters (Supabase, Google Gemini, BHASHINI) |
| `app/api/v1/` | Versioned FastAPI route handlers mounted under `/api/v1` |
| `data/` | Reference datasets and fixtures |
| `tests/` | Pytest unit and API integration tests |

## Frontend Module Responsibilities

| Directory | Responsibility |
| --- | --- |
| `src/components/` | Reusable UI components |
| `src/pages/` | Route-level screens |
| `src/layouts/` | Shared layout shells |
| `src/hooks/` | Custom React hooks |
| `src/services/` | HTTP/API clients (`api.js`) and future Supabase/voice clients |
| `src/utils/` | Pure UI formatting and helper utilities |
| `src/styles/` | Tailwind CSS entry stylesheet (`index.css`) |

## Current Status

This repository currently contains only the **monorepo foundation** (frontend landing screen + backend `GET /api/v1/health` + test harnesses). Financial calculations, scheme eligibility rules, database migrations, authentication, Gemini, and BHASHINI integrations are intentionally **not** implemented yet.
