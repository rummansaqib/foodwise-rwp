# Put FoodWise live (everyone can use it with a link)

GitHub Pages can only host static files, so the **backend** (login, database, reviews, admin) must run on a
host that runs Python. The easiest free way is **Render** with the files already in this repository.

## Option A: one link for everything (recommended)

1. Go to https://render.com and sign in with your GitHub account.
2. **New +  >  Blueprint**, choose the repository `rummansaqib/foodwise-rwp`, press **Apply**.
   Render reads `render.yaml` and the `Dockerfile`, builds the web app and the backend, and starts them.
3. After about 5 minutes you get a link like `https://foodwise-rwp.onrender.com`. Open it:
   guests, sign-up, login, reviews and `/admin-login` all work for everyone.
   (Free plan: the site sleeps after 15 minutes without visitors and needs about 30 seconds to wake up.)

### Keep accounts and reviews permanently (recommended)
The free Render disk is erased when the service restarts, so new accounts and reviews would be lost
(the 58 restaurants, demo user and admin come back automatically). To keep data:
1. Create a free PostgreSQL database at https://neon.tech (or Supabase) and copy its connection string.
2. In Render: your service > **Environment** > add `DATABASE_URL` = that connection string > Save.

### Change the admin password
Log in as the admin, or set it in the database; the demo admin is `admin@foodwise.pk` / `admin12345`
(change this before sharing the link widely).

## Option B: keep the GitHub Pages link and connect it to the live backend
1. Finish Option A and copy your Render link.
2. GitHub repository > **Settings > Secrets and variables > Actions > Variables > New repository variable**:
   name `API_URL`, value `https://YOUR-SERVICE.onrender.com/api`.
3. **Actions** tab > run **Deploy FoodWise RWP to GitHub Pages** again.
   `https://rummansaqib.github.io/foodwise-rwp/` now uses the real accounts, reviews and admin panel.
   Without `API_URL` the Pages link stays in guest mode.
