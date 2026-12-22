# Areeshaa'S WorKspacE — 100% Free Publish Guide (NO Credit Card / NO Billing)

## Option A: Render.com Free (Full App + Live AI + 9-AI Verifier — NO Card Needed!)

1. **Push latest updates to GitHub** (click the **GitHub** button in AI Studio).
2. Open **https://render.com** and sign in with your **GitHub** account (Free, no credit card needed).
3. Click **New + → Web Service** (or **New + → Blueprint** to auto-read `render.yaml`) and select your GitHub repository.
4. Use these settings (if not auto-filled by `render.yaml`):
   - **Plan:** Free
   - **Build Command:** `npm install --include=dev && npm run build && npx esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=server.mjs`
   - **Start Command:** `node server.mjs`
5. Under **Environment Variables**, add:
   - `NODE_ENV` = `production`
   - `GEMINI_API_KEY` = *(get a free key with no card from https://aistudio.google.com/apikey)*
   - Optional free/external keys for extra distinct models in 9-AI Verifier: `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`.
6. Click **Create Web Service** — in ~2 minutes your full app with live **9-AI Verifier** is publicly live at `https://areeshaa-workspace.onrender.com`!

> **Firebase Google Sign-In:** Add your live domain (e.g. `areeshaa-workspace.onrender.com` or `<username>.github.io`) in Firebase Console → Authentication → Settings → Authorized Domains.

---

## Option B: GitHub Pages (100% Free Static Frontend — NO Card Needed!)

1. Open your GitHub repository → **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Go to **Actions** tab → wait ~60 seconds for **Publish Areeshaa'S WorKspacE to GitHub Pages (Free)** to finish.
4. Your frontend + PWA + offline IndexedDB + Firebase sync go live at `https://<your-username>.github.io/<repo-name>/`!

*(Note: GitHub Pages only hosts static files; use Option A on Render.com to also run the live `/api/ai/*` and 9-AI Verifier backend for free without billing.)*
