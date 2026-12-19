# Publishing AivaVerse to GitHub

Step-by-step, from the local repo to a live URL. Follow Part 1 for a static
demo, Part 2 if you want real voice on the public link.

---

## 0. What you need

| Tool | Check | Notes |
|---|---|---|
| Git | `git --version` | any recent version |
| Node | `node -v` | 20 or 22 |
| GitHub CLI (optional) | `gh --version` | makes repo creation one command |

---

## Part 1 — Put the code on GitHub

### Option A: you are in the sandbox (repo is already committed)

The repo at `/workspace/aivaverse` has one commit on `main` (`d65d0ba`). All
that is missing is a remote.

```bash
cd /workspace/aivaverse
gh auth login                      # follow the browser / token prompt once
gh repo create aivaverse --public --source=. --remote=origin --push
```

Without the GitHub CLI, create an empty repo at github.com/new (no README, no
.gitignore — the repo already has both), then:

```bash
cd /workspace/aivaverse
git remote add origin git@github.com:<your-username>/aivaverse.git
git branch -M main
git push -u origin main
```

### Option B: you downloaded `aivaverse-github.zip`

The zip contains tracked files only — no `.git`, no `node_modules`. So
initialise, then push:

```bash
unzip aivaverse-github.zip
cd aivaverse
git init -b main
git add -A
git commit -m "Initial commit: AivaVerse"
gh repo create aivaverse --public --source=. --remote=origin --push
```

Or, with an existing empty repo:

```bash
git remote add origin git@github.com:<your-username>/aivaverse.git
git push -u origin main
```

---

## Part 2 — Turn on the live site (GitHub Pages)

The repo already contains `.github/workflows/pages.yml`, which runs
`npm ci && npm run build` and deploys `dist/` on every push to `main`.

1. Open the repo on GitHub.
2. **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Open the **Actions** tab and watch "Deploy to GitHub Pages" run. The first
   run takes about a minute.
5. Your URL is `https://<your-username>.github.io/aivaverse/`.

The workflow uses `base: './'`, so the subpath works without any config change.

**Verify it:**

- Landing screen loads with the three CTAs.
- **Enter Demo World** mounts the 3D town.
- **▶ Guided tour** runs the café scene to **✅ Approve introduction**.
- Open the voice call. The badge reads **`DEMO ENGINE`** — expected. Pages is a
  static host, so there is no `/api` process; the browser engine handles
  listening, speaking and replies on its own.

> Pages needs a public repo on the free plan. On a private repo, Pages requires
> a paid plan — use any static host instead (Netlify, Cloudflare Pages, Vercel),
> all of which build `dist/` from the same settings: build `npm run build`,
> output `dist`.

---

## Part 3 — Make voice real (optional)

`LIVE AI` needs `server/voice.mjs` running on a Node host, with the front end
served from the same origin so `/api` resolves without CORS.

Two ways to get a human-sounding voice:

| Path | Requirement | Badge |
|---|---|---|
| Neural voices | `pip install edge-tts` on the host | `NEURAL VOICE` |
| Full AI | `DEEPGRAM_API_KEY` in the host's env | `LIVE AI` |

### On a VPS or any box that can run Node

```bash
# one-time
git clone https://github.com/<your-username>/aivaverse.git
cd aivaverse
npm ci
npm run build
python3 -m pip install edge-tts        # skip if using a Deepgram key
export DEEPGRAM_API_KEY=...            # optional, see above

# run: API on 8787, preview server proxies /api to it
PORT=8787 node server/voice.mjs &
npx vite preview --host 0.0.0.0 --port 4173
```

`vite preview` serves `dist/` and proxies `/api` to `127.0.0.1:8787`
(`vite.config.ts`), so one port is enough. Put a reverse proxy or TLS
terminator in front of 4173 for HTTPS.

### On a PaaS (Render, Railway, Fly, etc.)

- **Build command:** `npm ci && npm run build`
- **Start command:** `PORT=8787 node server/voice.mjs & npx vite preview --host 0.0.0.0 --port $PORT`
- **Env:** `DEEPGRAM_API_KEY` if you have one. Without it and without
  `edge-tts`, the host reports `engine: "browser"` and the badge stays
  `DEMO ENGINE` — the demo still works.

Keep the API on 8787 on purpose: the proxy target in `vite.config.ts` is fixed
to that port.

### Check it

```bash
curl https://<your-host>/api/voice/config
# {"stt":true,"chat":true,"tts":true,"engine":"deepgram","languages":[...]}
```

Then reload the app: the badge in the voice card should read `LIVE AI` or
`NEURAL VOICE`.

**The key never reaches the browser.** It is read from `process.env` in the Node
process only. Never put it in a `VITE_*` variable — those are compiled into the
bundle.

---

## Part 4 — Before you share the link

- **Add a license.** The repo has none yet. On GitHub: **Add file → Create new
  file**, name it `LICENSE`, and pick a template (MIT is the usual choice for a
  demo). Then update the last line of `README.md`.
- **Repo description and topics.** Settings → About: "A cosy 3D town where AI
  agents meet and bring opportunities back to you." Topics: `ai-agents`,
  `three.js`, `react-three-fiber`, `voice`, `demo`.
- **Pin the Pages URL** in the About section so it sits at the top of the repo.
- **Videos.** The MP4s are deliberately not in git (they are 40+ MB and
  regenerable). If you want them on GitHub, attach them to a Release instead of
  committing them: **Releases → Draft a new release → attach files**.

---

## Part 5 — Shipping a change later

```bash
cd aivaverse
# edit
npm run build                 # optional sanity check before committing
git add -A
git commit -m "what changed"
git push
```

Pages redeploys on its own. If you changed anything that the deck or the videos
quote — agent count, community count, copy — check the "If you change X, also
do Y" table at the end of `AGENTS.md`.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Pages workflow fails on `npm ci` | lockfile out of sync | run `npm install` locally, commit the updated `package-lock.json` |
| Site loads blank | Pages source still set to "Deploy from a branch" | Settings → Pages → Source → **GitHub Actions** |
| 404 on assets | deployed from repo root instead of `dist` | the workflow uploads `path: dist`; don't change it |
| Voice badge stays `DEMO ENGINE` | static host, or the API isn't reachable | check `curl <host>/api/voice/config`; on Pages this is expected |
| Badge shows `NEURAL VOICE` but no sound | browser blocked audio before a click | click **Enter Demo World** once; audio needs a user gesture |
| `/api/voice/config` returns 403 | request went to the static host, not the API | confirm the proxy target and that the API process is on 8787 |
| Tour skips the café scene | `src/state/store.ts` changed and the script lost ownership | read §5 of `AGENTS.md` — the tour rules are listed there |
