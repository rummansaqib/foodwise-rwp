# FoodWise RWP

**AI-powered food discovery and meal planning for Rawalpindi / Islamabad** - Final Year Project
(UIIT, PMAS-Arid Agriculture University Rawalpindi).

FoodWise is a **frontend-only demo**: there is no server, no database and no login. The restaurants and
menus are a fixed dataset inside the code, and everything runs in the browser.

**Live demo:** https://rummansaqib.github.io/foodwise-rwp/

## What the app does

| Feature | Where |
|---|---|
| **Find Food** - enter a budget and number of persons (optional: area, cuisine, diet type, spice level, a dish name such as "karahi"). The app builds a **complete meal for the whole group** at every restaurant, ranks the restaurants, explains each score and lets you **choose a meal** | `src/pages/user/FindFood.tsx` |
| Restaurants, restaurant details and menus | `src/pages/user/Restaurants.tsx`, `RestaurantDetails.tsx` |
| Health & Diet profile (goal, diet, allergies, spice) - used in every search | `src/pages/user/HealthProfile.tsx` |
| History of chosen meals and favorites | `History.tsx`, `Favorites.tsx` |
| **Admin dashboard** - statistics, restaurant and menu management, recommendation analytics, data tools | `src/pages/admin/` |

**User / Admin switch:** there is no login. Click **User** or **Admin** in the "Prototype Demo Mode"
buttons at the top (or "Switch to User mode" in the admin sidebar).

## Run it

```bash
npm install
npm run dev        # open http://localhost:5173
npm test           # unit tests of the AI code
npm run build      # production build into dist/
```

Requires Node.js 18 or newer.

## How the AI works (for the supervisor)

All AI code is plain TypeScript in `src/ai/` - no server and no black box.

| File | What it does |
|---|---|
| `recommendationEngine.ts` | **Main brain.** For each restaurant: hard filters -> build a meal -> 8 weighted scores (Preference 20, Diet 20, Budget 15, Health 15, History 10, Rating 10, Distance 5, Variety 5) -> plain-language reasons -> sort. |
| `budgetOptimizer.ts` | **Dynamic programming.** `minCover()` is an unbounded-knapsack DP that finds the cheapest set of main dishes that feeds the group. The rest of the file reserves money for bread and drinks, upgrades dishes by "quality gain per rupee", and adds salad, starters and dessert while the budget and a calorie ceiling allow. |
| `tasteModel.ts` | **TF-IDF + cosine similarity.** Learns the user's taste from the meal history and nudges the Preference score (max +/-2 points). Neutral when there is no history. |
| `filters.ts` | Hard rules: allergies, vegetarian/vegan, diet types, spice level, searched dish. |
| `dietEngine.ts` | Rule-based diet compatibility (compatible / warning / incompatible) with reasons. |
| `behaviorAnalyzer.ts` | Finds eating patterns in the history for the History page. |

## Folder structure

```
foodwise-rwp/
|-- index.html              page that loads the app
|-- package.json            scripts and dependencies
|-- vite.config.ts          build tool settings (+ test settings)
|-- tailwind.config.js      colours and fonts
|-- capacitor.config.ts     wraps the web app as an Android app (see ANDROID_SETUP.md)
|-- .github/workflows/      automatic deployment to GitHub Pages
|-- public/                 static files (404 page for GitHub Pages)
|-- tests/
|   `-- ai.test.ts          unit tests: optimizer, taste model, Find Food
`-- src/
    |-- main.tsx            entry point
    |-- App.tsx             chooses User pages or Admin dashboard (the demo switch)
    |-- types/              all TypeScript types
    |-- context/            AppContext.tsx - shared state (role, profile, catalog, history ...)
    |-- services/
    |   |-- storage.ts      the only file that touches browser localStorage
    |   `-- analytics.ts    admin statistics calculated from the search log
    |-- ai/                 recommendation engine, optimizer, taste model, filters, diet rules
    |-- data/
    |   |-- catalog/        compact restaurant + menu definitions
    |   |   |-- desiAndBbq.ts
    |   |   |-- fastFoodAndPizza.ts
    |   |   |-- cafesBakeriesAndMore.ts
    |   |   `-- restaurantDefinition.ts   format of one definition
    |   |-- restaurants.ts, menuItems.ts  build the full data from the catalog
    |   |-- defaultProfile.ts, historySeed.ts
    |-- components/         reusable UI pieces (cards, filter panel, charts ...)
    `-- pages/
        |-- user/           Home, Find Food, Restaurants, History, Favorites, Health, About
        `-- admin/          Dashboard, Restaurants, Menus, Analytics, Data, Settings
```

## Where data is kept

Everything is stored in the browser (`localStorage`) through `src/services/storage.ts`: the health
profile, history, favorites, edits made by the admin and the log of searches that feeds the analytics.
**Admin > Data Management** can reset, export and import this data.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the app and publishes it to GitHub Pages.
Enable it once under **Settings > Pages > Source: GitHub Actions**.

## Android

`ANDROID_SETUP.md` explains how to package the same web app as an Android app with Capacitor.

## Notes

- Prices are estimates and nutrition values are rough demonstration figures.
- Restaurant ratings are fixed demo values; the app has no reviews or user ratings.
