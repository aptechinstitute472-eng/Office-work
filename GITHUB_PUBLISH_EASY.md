# Areeshaa'S WorKspacE — Free Public Publish Guide (Easy 1-Minute Setup)

## Option 1: GitHub Pages (100% Free Static Hosting + PWA + Local & Firebase Sync)

This repository already includes a ready-made one-click workflow:
`.github/workflows/deploy-github-pages.yml`

### Steps (Sirf 3 Asaan Steps):
1. **Push to GitHub**: Use the **GitHub** button in AI Studio chat (or upload this folder to a new public GitHub repository with branch `main`).
2. **Turn On GitHub Pages**:
   - Open your GitHub repository -> **Settings** -> **Pages**.
   - Under **Build and deployment -> Source**, select **GitHub Actions**.
3. **Live URL Ready**:
   - Go to the **Actions** tab -> click **Publish Areeshaa'S WorKspacE to GitHub Pages (Free)** -> wait ~60 seconds.
   - Your app will be live for free at `https://<your-username>.github.io/<repo-name>/`!

> **Note about Firebase Sign-In on GitHub Pages:** Add `<your-username>.github.io` under Firebase Console -> Authentication -> Settings -> Authorized Domains so Google Sign-In & cloud sync work on your public link.

---

## Option 2: Free Full-Stack Hosting (Frontend + Live Server-Side AI & 9-AI Verifier)

GitHub Pages serves static browser files only (IndexedDB + Firebase Firestore work fully there). To also run the Express `/api/ai/*` routes and **9-AI Verification Center** publicly:
- Use **Publish** in AI Studio directly, OR connect the same GitHub repo to **Render / Railway / Fly.io** with:
  - Build command: `npm install && npm run build`
  - Start command: `npm run start`
  - Environment variables (Secrets):
    - `GEMINI_API_KEY` (required — powers all AI modules & 9-AI Verifier)
    - `OPENAI_API_KEY` (optional — enables live ChatGPT `gpt-4o-mini` in Reviewers #2 & #9)
    - `ANTHROPIC_API_KEY` (optional — enables live Claude in Reviewer #4)
    - `GROQ_API_KEY` (optional — enables live Llama 3.3 in Reviewer #3)
    - `DEEPSEEK_API_KEY` (optional — enables live DeepSeek in Reviewer #5)
    - `OPENROUTER_API_KEY` (optional — enables live OpenRouter in Reviewer #6)

Never paste API keys into frontend files or commit `.env` to GitHub. Keep keys strictly in your host's Secrets / Environment Variables panel.
