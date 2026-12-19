# FoodWise RWP

**AI-Powered Personalized Food Discovery & Recommendation System for Rawalpindi**
Final Year Project, BS Computer Science, UIIT, PMAS-Arid Agriculture University Rawalpindi.

Tell FoodWise your **budget** and **how many people** are eating, and it plans a complete meal for the
group at the best-matching restaurants, using your taste, diet, health goal, history and the public reviews.

## Run it (one command)

Needs **Python 3.9+** and **Node.js 18+**.

```bash
python start.py          # Windows: double-click run.bat   |   macOS/Linux: ./run.sh
```

The first run creates a virtual environment, installs packages, builds the web app, creates and seeds the
SQLite database and starts everything. Open **http://127.0.0.1:8080**. Stop with Ctrl+C.
Options: `--dev` (Vite hot reload on :5173), `--reseed` (reset database), `--rebuild`.

```
 Browser / Android app
        |
 API Gateway  :8080   serves the web app, proxies /api/*, rate limiting, request ids
        |
 FastAPI backend :8000   JWT login, roles, recommendation engine, reviews, admin API  (Swagger: /docs)
        |
 SQLite database (backend/foodwise.db)   (PostgreSQL possible via DATABASE_URL)
```

## The three modes

| Mode | How to enter | What it can do |
|---|---|---|
| **Guest** | Just open the site ("Continue as guest") | Find Food with the bundled dataset (runs in the browser, works offline), browse restaurants, read public reviews, keep profile/history/favorites on this device. Cannot write reviews. |
| **User** | Sign up or log in on the **Account** page (demo: `demo@foodwise.pk` / `password123`) | Everything a guest can, plus: saved account (bcrypt-hashed password, JWT), server-side Find Food, history and favorites stored in the database, **write / edit / delete your own review with 1-5 stars**. |
| **Admin** | **/admin-login** (demo: `admin@foodwise.pk` / `admin12345`) | Dashboard with live figures, manage restaurants, menus and users, moderate reviews (hide / approve / delete), recommendation analytics, settings. Admin routes are rejected by the server for non-admin accounts. |

**Reviews and star ratings.** Reviews are public. Each user has one review per restaurant (writing again edits it).
The restaurant rating shown everywhere is recalculated whenever a review is added, edited, hidden, approved or deleted:
`rating = (base_rating x 5 + sum of approved stars) / (5 + number of approved reviews)`. Each review is also analysed
for sentiment per aspect (Taste, Service, Portion, Price, Cleanliness, Ambience).

**Live for everyone:** see `DEPLOY_LIVE.md` (one-click Render deployment with the included `Dockerfile` and `render.yaml`). GitHub Pages alone hosts only the static site, so without a backend it runs in Guest mode.

## The AI in the project

| Part | File (frontend / backend) | What it does |
|---|---|---|
| Recommendation engine | `src/ai/recommendationEngine.ts`, `backend/app/ai/recommendation_engine.py` | Weighted score of 8 factors: Preference 20, Diet 20, Budget 15, Health 15, History 10, Rating 10, Distance 5, Variety 5. |
| Budget optimizer | `budgetOptimizer.ts`, `budget_optimizer.py` | Builds the group meal within budget: dynamic programming (`minCover`, an unbounded-knapsack) finds the cheapest way to cover the remaining people; a greedy step upgrades mains with the leftover money. |
| Taste model | `tasteModel.ts`, `recommendation_engine.py` | TF-IDF vectors of dishes and cosine similarity to what the user chose before. |
| Diet engine | `dietEngine.ts`, `diet_engine.py` | Allergies, diet types, spice and health goal checks per dish. |
| Sentiment analyzer | `sentimentAnalyzer.ts`, `sentiment_analyzer.py` | Lexicon-based aspect sentiment for every review. |
| Behavior analyzer | `behaviorAnalyzer.ts`, `behavior_analyzer.py` | Eating-pattern insights from the history. |

## Project layout

```
src/                React + TypeScript + Vite + Tailwind frontend
  ai/               recommendation, budget, diet, taste, sentiment, behaviour (TypeScript)
  components/       reusable UI pieces
  context/          AppContext: mode (guest/user/admin), auth, profile, favourites, history, reviews
  data/             bundled sample dataset (catalog/ = restaurant + menu definitions)
  pages/user/       Home, Find Food, Restaurants, Restaurant Details, Health & Diet, History, Favorites, Account, About
  pages/admin/      AdminLogin, Dashboard, Restaurants, Menus, Users, Reviews, Analytics, Data, Settings
  services/         apiClient (REST + JWT), storageService (localStorage), mappers
backend/            FastAPI app: routers, models, AI modules (Python), seed_data.py, schema.sql, tests
gateway/            API gateway (reverse proxy, static hosting, rate limiting) + tests
tests/              ai.test.ts  (vitest unit tests of the AI code)
start.py            one-command launcher
```

## Tests

```bash
cd backend && pip install -r requirements-dev.txt && pytest     # API tests (auth, roles, guest, reviews, recommend, admin)
pytest gateway/tests                                            # gateway tests
npm install && npm test                                         # frontend AI unit tests (vitest)
npx tsc --noEmit                                                # type check
```

## Configuration
* `backend/.env` (copy `backend/.env.example`): `FOODWISE_SECRET_KEY`, `DATABASE_URL`, `FOODWISE_CORS_ORIGINS`.
* Gateway: `GATEWAY_RATE_LIMIT`, `GATEWAY_AUTH_RATE_LIMIT`, `FOODWISE_BACKEND_URL`.
* Frontend: `VITE_API_BASE_URL` (default `/api`), `VITE_BASE_PATH` for sub-path hosting.

## Android
`ANDROID_SETUP.md` explains how the same web app is wrapped with Capacitor and opened in Android Studio.

## Honest notes
* The restaurant and menu data is a sample collected for the project, not every restaurant in Rawalpindi; nutrition values are approximate.
* Sentiment analysis is rule-based, not a trained neural model.
* The gateway rate limiter is in-memory (single process).
* FoodWise is a decision-support tool, not medical advice.
