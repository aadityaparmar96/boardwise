# BOARDWISE — standalone HTML edition

This is a separate, no-build HTML5/CSS/vanilla JavaScript edition of your existing BOARDWISE application. The Lovable app is unchanged. No React, TypeScript, JSX, frontend build or dependency installation is required to use the website.

## Start here

1. Extract the ZIP, keeping its folder structure.
2. Open `index.html` in a modern browser. All eleven sections, editing, countdowns, planning, analytics and JSON/ICS transfers work locally without an AI connection.
3. For reliable storage, notifications and Gemini, host the website over HTTPS. File-based browser storage is browser-dependent; export backups before moving or renaming the folder.
4. To keep your real workspace, export **Settings → Export JSON backup** from the existing Lovable app, then import that backup in the HTML edition's Settings. Browser storage is isolated by website origin: a downloaded file/GitHub Pages site cannot automatically read the Lovable app's storage.

## Files

- `index.html`: main entry point and page shell.
- `style.css`: preserved BOARDWISE design and responsive styling.
- `script.js`: navigation, forms, localStorage, calendars, notifications, analytics and planner controls.
- `model.js`: original browser-safe calculations and version-one data validation in plain JavaScript.
- `ai.js`: structured-result validation, rule-based fallback, protected sessions and endpoint communication. **No Gemini API key belongs here.**
- `features.js`: shared migration, focus/activity, revision and weakness rules.
- `feature-ui.js` / `feature-style.css`: integrated vanilla study-tool pages and layouts.
- `vendor/lucide.min.js`: locally bundled Lucide icons; license included.
- `vendor/katex/`: offline mathematical rendering and fonts; license included.
- `backend/`: separately deployable Gemini endpoint; never publish this folder to GitHub Pages.
- `backend/.dev.vars.example`: placeholder for the two server secrets — copy it to `backend/.dev.vars` for local `wrangler dev` only.
- `.gitignore` and `backend/.gitignore`: keep `.dev.vars`, `.env`, `.wrangler/` and `node_modules/` out of version control.
- `tests/`: independent rule and endpoint tests, not needed to run the website.

The analytics charts use the original native HTML progress charts, so Chart.js is not needed. Icons are local; the optional Google Fonts stylesheet needs internet and falls back to Arial offline.

## GitHub Pages

Create a GitHub repository, upload only the website files (`index.html`, `style.css`, `script.js`, `model.js`, `ai.js`, `features.js`, `feature-ui.js`, `feature-style.css`, `favicon.ico`, `vendor/`) into its root, and select that branch/root in **Settings → Pages**. The eleven sections use hash navigation, so there are no deep-link routing requirements. Deploy the `backend/` separately; GitHub Pages cannot run it or protect an API key.

The included `.gitignore` keeps local secret files (`.dev.vars`, `.env`), the Workers cache (`.wrangler/`) and `node_modules/` out of the repository, so a key you paste while testing cannot be pushed. Only the placeholder file `backend/.dev.vars.example` is tracked, and it contains no real value.

## Data and migration

The original `boardwise-v1` localStorage key and version-one data format remain readable. Extra fields add difficulty (default Medium), sessions, per-date availability and AI settings/history without discarding original profile, exam, event, subject, chapter, activity and preference data. On the first successful save on an existing origin, the original JSON is retained under `boardwise-v1-pre-html`; Settings can export that copy. A corrupt saved workspace is not overwritten on startup. Importing or resetting explicitly replaces data only after confirmation.

Export JSON backups regularly. A restore on a different origin requires an explicit import. Endpoint access tokens are tab/session-scoped and are not included in JSON backups; Gemini provider keys never enter browser storage.

## Planning behavior

- Daily and seven-day schedules include subject, chapter, task type, duration, priority, time slot and explanation.
- Completed chapters receive spaced Revision tasks only, linked to a pending revision. They never receive new Learning or Practice tasks. Pending chapters may still receive all three task types.
- Completing a Learning session completes its chapter; completing Practice/Revision marks that session complete without falsely completing the chapter.
- Locked or manually edited sessions are preserved exactly during regeneration. If a protected Learning/Practice session's chapter is completed, it remains inactive history. Pending linked Revision sessions stay active and consume capacity.
- Locked/edited sessions can exceed a newly reduced study budget; they are not silently changed. A visible warning identifies the overage, and no extra tasks are added.
- Missed past unprotected tasks are marked Missed on startup/day rollover and prioritized by regeneration. Locked/edited tasks are not silently marked missed.
- Academic changes recalculate rule-based recommendations immediately. Gemini recalculates only when explicitly enabled with consent and Automatic AI updates selected; it runs while the page is open and respects cooldowns.
- Manual date-specific hours can be set with the clock icon beside each schedule day. The assistant also recognizes tomorrow-hour and missed-subject commands. Without Gemini, conversational responses are clearly labeled Rule-based and are limited to these rules; they are not presented as real AI.
- After the first upcoming examination starts, no new sessions for that subject are scheduled.

## Real Gemini setup

See `backend/SETUP.md`. The included endpoint uses Google's documented `gemini-3.5-flash-lite` model, streamed structured JSON and a server-side Google AI Studio key. Google currently lists free-of-charge input/output on its Standard Free Tier. Eligibility, country/account access and quotas are controlled by Google and may change; no code activates billing or upgrades an account. Keep the Google project on the free tier and do not enable billing if you require no paid usage.

A Cloudflare Workers free account is used to host the independent endpoint and its durable quota guard. Its free limits are separate from Google's. You can use the entire website without either account.

## Privacy and security

AI is opt-in. Gemini requests send subjects, exam dates/times, chapters (including difficulty/completion), study hours, recent session history and recent assistant messages. Profile names, exam locations and exam notes are omitted. Do not include sensitive information in chapter names or assistant messages. Google says Free Tier data can be used to improve its products; review its terms before enabling. Confirmed endpoint results are briefly stored in the durable guard for deduplication; academic workspace persistence stays in browser localStorage.

The endpoint is for your private, single-owner use: it checks an exact website origin and a separate access token. The access token authorizes calls and must not be publicly shared, but it is not the Google provider key. CORS alone is not authentication. For a public multi-user site, add proper user authentication and per-user quotas rather than distributing the owner token.

## Verification

`node --test tests/*.test.mjs` runs the independent tests (Node is needed only for developer tests, not for the website).

Verified: original version-one backup import; saved-data refresh; all six sections; chapter, examination and event editing; calendars/timeline; daily and seven-day schedules; locking; assistant tomorrow-hours adjustment; JSON/ICS download and JSON restore; malformed-backup rejection; direct `index.html` opening; desktop and 810px, 390px, 360px layouts; structured AI-result persistence and rate-limit/invalid-result fallback using controlled test responses. Independent endpoint tests cover authorization, strict origins, structured streaming, quota cooldowns, denials and server-side chapter validation.

**Not verified:** a live Google Gemini request or deployed Cloudflare endpoint. No owner key or deployed endpoint was supplied. Configure those and generate a plan in the website to complete that verification. This download is implementation-ready, not an already connected AI service.

Official references, checked 5 December 2026:

- https://ai.google.dev/gemini-api/docs/pricing
- https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite
- https://ai.google.dev/gemini-api/docs/structured-output?generate-content=true
- https://ai.google.dev/api/generate-content
- https://developers.cloudflare.com/workers/platform/pricing/

## New study tools (HTML edition v2)

- **Study Consistency:** rolling twelve-month heatmap, date selection, focused minutes, current/longest streak and last-seven-day active count. Existing chapter activity is preserved, but is never converted into invented study minutes.
- **Smart Revision:** completing a chapter creates reviews at 1, 3, 7, 14 and 30 days. Configure intervals for future completions. Easy/Moderate/Difficult outcomes update self-rated confidence by +1/0/−1 (bounded 1–5). Difficult outcomes bring the next unprotected review to tomorrow. Manual dates, completed revisions and reviews with locked/manually edited planner sessions remain unchanged. Manual scheduling/rescheduling is available.
- **Chapter Intelligence:** confidence ratings, actual mock score entry/deletion, revision evidence, neglected topics and subject comparisons. Neglect means no study recorded in 14 days, or a missing/past target with no history. Actual averages use recorded tests only. Ask Gemini opens the existing contextual assistant; a clearly labeled rule-based recommendation is available offline.
- **Focus Mode:** 25/5, 50/10 and custom intervals (focus 1–180 min, breaks 1–60 min), subject/chapter/goal selection, pause/resume/reset, immersive view and local history. Timers use an absolute deadline and survive refresh. Completed focus blocks, not unfinished time or breaks, add focused minutes exactly once. A completed block pauses at the break stage; start it when ready. Reset discards unfinished minutes.
- **Formula Vault:** create/edit/delete/favorite, search and subject/chapter filtering, quick revision and clearly labeled demo formulas. KaTeX and its fonts are bundled locally for offline equations. Enter LaTeX without enclosing dollar signs.

The shared `features.js` validates additions without changing the version-one storage key. Exported backups include all new records. Only the existing app writer saves the workspace; corrupt imports are rejected before saving. Removing a chapter removes its dependent study records and clears formula chapter links; removing a subject removes its vault entries as well.

Gemini context now includes revisions, focus history, self-rated confidence, actual mock scores, weakness signals and formula metadata (not formula bodies). The provider key stays in the separately deployed endpoint. **Live Gemini still needs the owner's endpoint deployment and secret; no live provider call has been verified.** Redeploy the updated endpoint to enable linked spaced-revision output.

### Version-two verification

64 independent rule/endpoint tests passed. Browser checks covered chapter completion → five revisions → weekly revision plan, revision outcomes and rescheduling, confidence and actual score entry, 25/5 and 50/10/custom timers, pause/resume/refresh/reset and immersive mode, focus completion → history → heatmap, formula CRUD/favorites/search/filter/quick revision, backup export/import round-trip, AI quota fallback, direct local HTML opening and 1280px/810px/390px/360px layouts. Screenshots of all eleven sections and the new mobile layouts were inspected. Controlled endpoint responses were used for AI checks; no live provider call was made.
