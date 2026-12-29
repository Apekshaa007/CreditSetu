# CreditSetu Frontend Deployment Guide

## Build & Output

- **Root Directory**: `frontend`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

## Required Environment Variables

Configure these public Vite environment variables in your hosting provider (Vercel, Netlify, Cloudflare Pages, etc.). Never set `SUPABASE_SERVICE_ROLE_KEY` or database credentials in the frontend.

| Variable | Description | Example (Production) |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL of the FastAPI backend (`/api/v1`) | `https://api.creditsetu.example.com/api/v1` |
| `VITE_SUPABASE_URL` | Public Supabase project URL | `https://your-project.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Public Supabase anon/publishable key | `eyJ...` |

## SPA Route Fallback

Client-side routing (`/app/dashboard`, `/app/onboarding`, etc.) requires rewriting all non-asset routes to `/index.html`:

- **Vercel**: Configured in `frontend/vercel.json`.
- **Netlify / Cloudflare Pages**: Configured in `frontend/public/_redirects`.
