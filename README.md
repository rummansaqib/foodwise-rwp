# FoodWise RWP

**AI-Powered Personalized Food Discovery & Recommendation System for Rawalpindi**
*Final Year Project prototype*

FoodWise helps a user decide what to eat based on budget, group size,
preferences, dietary goals, health restrictions, eating history, restaurant
ratings, distance, and context — not just a restaurant directory.

This repository contains the web app, a FastAPI backend with a database,
an API gateway, and an Android (Capacitor) wrapper.

## Run the complete system locally (one command)

You need **Python 3.9+** and **Node.js 18+** installed. Then, in this folder:

```bash
python start.py          # Windows: double-click run.bat   |   macOS/Linux: ./run.sh
```

The first run creates a virtual environment, installs everything, builds the
web app, creates and seeds the database, and starts all services. Open
**http://127.0.0.1:8080**.

```
 Browser / Android app
        │
        ▼
 API Gateway  :8080   serves the web app, proxies /api/* , rate-limits, logs, request IDs
        │
        ▼
 FastAPI backend :8000   JWT auth, roles, recommendation engine, admin API   (Swagger: /docs)
        │
        ▼
 SQLite database (backend/foodwise.db)  — swap to PostgreSQL with DATABASE_URL
```

| Account | Login | Can do |
|---|---|---|
| User | `demo@foodwise.pk` / `password123` | Find Food (server engine), history, favorites, reviews |
| Admin | `admin@foodwise.pk` / `admin12345` | Everything above + real admin panel (switch **Admin** in the top bar) |

Options: `python start.py --dev` (adds Vite hot-reload on :5173), `--reseed` (reset database), `--rebuild`.
Stop with Ctrl+C.

### Three ways to run it

| Mode | How | Data |
|---|---|---|
| **Full stack** | `python start.py` | Real accounts, database, server-side AI, admin panel |
| **Standalone demo** | `npm install && npm run dev` (no backend) | Bundled dataset in browser localStorage |
| **GitHub Pages** | see `GITHUB_DEPLOY.md` | Same standalone demo, auto-detects no backend |

The frontend detects the backend automatically; if it is unreachable the app
falls back to the offline demo dataset, so it never breaks.

### Configuration
* `backend/.env` (copy from `backend/.env.example`): `FOODWISE_SECRET_KEY`, `DATABASE_URL`, `FOODWISE_CORS_ORIGINS`.
* Gateway env vars: `GATEWAY_RATE_LIMIT`, `GATEWAY_AUTH_RATE_LIMIT`, `FOODWISE_BACKEND_URL` (see `gateway/gateway.py`).
* Frontend `.env`: `VITE_API_BASE_URL` (see `.env.example`; default `/api`).

### Tests
```bash
cd backend && pip install -r requirements-dev.txt && pytest          # 18 API tests
cd .. && pytest gateway/tests                                         # 5 gateway tests
npx tsx scripts/export_catalog.ts                                     # regenerate backend/data/catalog.json from the frontend dataset
```

### Project layout
```
src/        React + TypeScript + Vite + Tailwind frontend
backend/    FastAPI app (routers, models, AI modules), seed data, tests, schema.sql
gateway/    API gateway (reverse proxy + static hosting + rate limiting)
scripts/    export_catalog.ts  (single source of truth for the demo dataset)
start.py    one-command launcher  (run.bat / run.sh wrap it)
```

## Running it on Android / Android Studio

See `ANDROID_SETUP.md` for the exact commands (`npx cap add android` etc.).
This wraps the same web app into a real Android project you open and run
directly in Android Studio, with or without the backend connected.

## What's real vs. what's a documented simplification

Being upfront about this matters for an FYP defense:

| Area | What it actually is |
|---|---|
| Recommendation engine | Real, running weighted-scoring code (`src/ai/recommendationEngine.ts`, ported to `backend/app/ai/recommendation_engine.py`, which adds a small TF-IDF taste nudge), not a mock. Documented as rules + optimization + a scikit-learn TF-IDF/cosine-similarity personalization signal, structured so a trained ranking model could replace the scoring step later. |
| Budget optimizer | Real greedy constructive algorithm, not hardcoded results — try different budgets/persons and it recomputes. |
| Auth | Real bcrypt password hashing + JWT when the backend is connected, with role-based access (`users.is_admin`; all `/admin/*` routes return 403 for normal users). Without the backend, the User/Admin switch is a login-free local demo. |
| API gateway | Real reverse proxy (`gateway/gateway.py`): rate limiting, request IDs, logging, static hosting. Single-process, in-memory limiter — fine for one machine; use nginx/Kong plus Redis for production scale. |
| Database | Real SQLite (swap `DATABASE_URL` for PostgreSQL any time — see `backend/README.md`) when connected; localStorage when running standalone. |
| Sentiment analysis | Real rule-based aspect sentiment (lexicon + keyword matching), not a trained transformer — documented as swappable for one later. |
| Restaurant dataset | Demo data, clearly labeled as such throughout the UI — not a claim of covering every real Rawalpindi restaurant. |
| Known limitation | The headline "best food" and the group meal are computed independently, so the best food may not appear in the meal. |
| Nutrition figures | Demonstration data, labeled as such — not verified nutritional facts. |

## Tech stack

React 18, TypeScript, Vite, Tailwind CSS, Lucide icons, Recharts, React
Router — frontend. FastAPI, SQLAlchemy, SQLite/PostgreSQL, scikit-learn,
python-jose, passlib — backend. Capacitor — Android packaging.

## Project structure

```
src/
├── ai/                 Recommendation engine, budget optimizer, diet engine, behavior analyzer, sentiment analyzer
├── components/         Reusable UI (cards, modals, filter panel, nav, etc.)
├── context/            AppContext — role switching, auth, profile, favorites, history, reviews, toasts
├── data/                Demo dataset generators (restaurants, menu items, users, reviews, history)
├── pages/
│   ├── user/            Home, Find Food, Restaurants, Restaurant Details, Health & Diet, History, Favorites, Account, About
│   └── admin/            Dashboard, Restaurants, Menus, Users, Reviews, Analytics, Data Management, Settings
├── services/            storageService (localStorage), apiClient (backend + fallback detection)
└── types/               Shared TypeScript interfaces

backend/
├── app/
│   ├── ai/               Python ports of the same recommendation/budget/diet/behavior/sentiment logic
│   ├── core/             Database engine, security (JWT/bcrypt)
│   ├── models/            SQLAlchemy ORM models
│   ├── routers/           auth, restaurants, recommend, history/favorites, reviews, admin
│   └── seed_data.py       Populates the demo dataset into the real database
└── schema.sql            Raw SQL DDL (for your ER diagram / report)
```

## Deploying to other static hosts

The `VITE_BASE_PATH` build-time variable controls the app's base path for
any static host (GitHub Pages, Netlify, Vercel, S3, etc.):

```bash
VITE_BASE_PATH=/your-sub-path/ npm run build
```

Leave it unset (defaults to `/`) when deploying to your own domain's root.


## Data format: spice levels and diet types (multi-valued)

Every dish carries **one or more** spice levels and diet types, written side by side in the catalog:

```
Name|Category|Price|Serves|SpiceLevels|DietTypes
Chicken Karahi (Half)|K|1700|2|Medium/Spicy|High Protein/Low Sugar
```

The full menu with these columns is in `docs/menu_catalog.csv`. Rules used by the engine:
selected **diet types** must ALL be satisfied by the main dish; selected **spice levels** match if ANY applies.
Filters, cuisines, areas and meal types shown on screen are derived from the database, so a cuisine
appears only when at least one restaurant has it (currently every shown cuisine has at least 4 restaurants,
(Biryani and Chinese have 5 each)). Add a restaurant with a new cuisine in Admin → Restaurants and it appears automatically.

## Search within your budget

After setting budget and persons, type a dish ("biryani", "karahi", "kheer") in *Craving something specific?*.
If nothing fits, the message says exactly why (no restaurant for that cuisine/area, diet or spice combination impossible,
dish not on any menu, rating/distance too strict, or budget too low with the minimum amount needed).

## Privacy of reviews

Reviews and ratings are personal: a user only sees their own (`GET /reviews/mine`), they do not change the restaurant's
public rating, and only the admin can see all reviews. After login/sign-up the app opens the Find Food page.
