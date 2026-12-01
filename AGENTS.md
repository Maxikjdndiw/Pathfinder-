# AGENTS.md: handoff for coding agents

## 1. What this is
Pathfinder DE (mypathfinder.site) shows school students in Germany careers, degree programmes, scholarships and internships they rarely hear about, and helps them get there.
It has a landing page, a quiz ("Pathfinder Run"), an AI coach for pilot participants (access code login) and a direct chat with a human mentor.

## 2. Structure and key files
- Vite multi-page site, TypeScript, no framework. Entry pages are listed in `vite.config.ts` (rollupOptions.input).
- `index.html` + `src/main.ts`: landing page. `src/film.ts`, `src/styles/film.css`: film look (videos, reveal, nav over dark scenes).
- `quiz.html` + `src/quiz/` (`ui.ts`, `engine.ts`, `content.ts`, `card.ts`, `poster.ts` = "Als Story teilen" PNG).
- `app.html` + `src/app/` (`main.ts` coach logic, `dashboard.ts`, `offers.ts`, `map.ts`; styles `app.css`, `theme.css`, `dashboard.css`, `film.css` loaded last).
- `404.html` + `src/notfound.ts`. `impressum.html`, `datenschutz.html` (+ `src/legal.ts`). `mentor.html` (mentor page, served only via `/m/<MENTOR_PFAD>`).
- Shared components: `src/components/` (`film-grain.ts` + `src/styles/grain.css` = SVG grain, `lower-third.ts`, `polaroid-clips.ts`, `scroll-story.ts`, `faq.ts`, ...).
- `netlify/functions/*.mts`: API (`chat` = Anthropic, `zugang` = issue access code, `login`, `mentor-*`, `upload`, `datei`, `profilbild`, `vorlage`). Shared code in `netlify/functions/_shared/` (`store.ts` Netlify Blobs, `mail.ts` Resend, `limits.ts`, `prompt.ts`, `mock.ts`).
- `app-data/` (offers JSON etc.) is compiled by `scripts/build-app-data.mjs` into `*.generated.ts` (gitignored, runs before build/test).
- `public/film/`: videos, posters, `grain.svg`, `intro.mp4` (loading screen), `launch-film.mp4` (with sound), `og-image.jpg`.
- `netlify.toml`: build `npm run build`, publish `dist`, redirects `/quiz` and `/app`.

## 3. Run locally
- `npm install`, then `netlify dev` (Netlify CLI; functions and env vars from Netlify or a local `.env`).
- Env var NAMES only (values are set by the owner in Netlify, never ask for them, never write them into files):
  `ANTHROPIC_API_KEY`, `PATHFINDER_ACCESS_CODES`, `MAIL_API_KEY`, `MAIL_ABSENDER`, `MENTOR_PFAD`, `MAX_NEUE_CODES_PRO_TAG`.
- Without a real AI key: `PATHFINDER_MOCK=1` gives canned answers ("Testmodus").
- If `netlify dev` cannot start (it needs to download its edge runtime): `PATHFINDER_MOCK=1 npx vite` also runs the functions in-process (see the `local-functions` plugin in `vite.config.ts`). Blob storage is then in memory and resets on restart.
- Checks: `npm test` (vitest), `npm run build` (includes `tsc --noEmit` for site and functions).

## 4. Design rules
- Film look. Tokens: `--film #0B0B0C`, `--papier #F4F1EA`, `--tinte #1D1D1F`, `--warmgrau #6F6B63`, `--linie #E3DED3`, `--linie-dunkel #2A2A2E`, `--blau #0066CC` (`#2E8BFF` on black), cards `#FBF9F4`.
- Headings and card titles in Newsreader 400 (letter-spacing -0.02em); body text, inputs and buttons in the sans (Inter).
- Small labels: capitals, letter-spacing 0.25em, `--warmgrau`.
- Main buttons flat: `--tinte` background, `--papier` text, no gradient or gloss. Secondary buttons transparent with a `--linie` border.
- Blue only for links, focus rings, ticks and the pilot banner.
- Grain only on pictures and films, via `.grain` (`--grain` 0.6 films, 0.5 photos). Paper and plain dark areas stay smooth.
- Photos greyscale (`grayscale(1) contrast(1.2)`), videos `grayscale(1) contrast(1.05)`. The founder photo on the lanyard card stays in colour.
- Every animation needs a `prefers-reduced-motion` fallback. Check desktop (1440 px) and phone (390 px).
- Never name the founder's school; say "Privatschule bei Schleswig".

## 5. Current state (1 Dec 2026)
- `main` is clean and pushed; last commit `38ac096` (loading screen fix). Production deploys automatically from `main` (Netlify project `pathfinderde`, domain mypathfinder.site).
- `app-screenshots.zip` in the root is a local file for the owner, ignored via `.git/info/exclude`. Do not commit it.
- Open tasks:
  - The "Für wen" mini clips are missing: `public/film/clip-finance.mp4`, `clip-beratung.mp4`, `clip-design.mp4`, `clip-mode.mp4`, `clip-tech.mp4`. The code is ready; until the files exist the photo stays.
  - The music in `launch-film.mp4` ("three" by Cult Member) needs a licence for public use; the owner has not confirmed one.
  - The intro clip carries a "Made in Raylight" watermark and ends on a colour-palette frame; replacing or trimming it is still open.
  - In the launch film, the intro sound is much quieter than the music; adjusting the levels was offered, not requested yet.
  - Loading screen fix (`38ac096`): not yet confirmed by the owner on iPhone Safari, iPad and Windows.
  - The Netlify form "neue-anmeldung" needs form detection and an email notification switched on in Netlify; not confirmed as done.

## 6. Rules
- All website text in German. Code comments may be English. No emojis in code.
- Do not push or deploy until the owner says so explicitly ("push").
- Ask before replacing an existing feature. Do not change the design unless asked.
- Never work on files at the same time as another AI; one agent at a time.
- Never put API keys, access codes or student data into files, commits or messages. Never open or print `.env`.
- Do not touch the mentor admin unless asked.
