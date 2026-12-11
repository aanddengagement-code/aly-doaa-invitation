# Aly & Doaa — Engagement Invitation

Two **separate, directly accessible** invitations (not a language switcher):

| URL | Language |
|---|---|
| `/en/` | English — LTR, Cormorant Garamond italic + Jost |
| `/ar/` | Natural Egyptian Arabic — RTL, Aref Ruqaa + Amiri (verse) + Tajawal |

`/` only redirects to `/en/` (or `/ar/` if the visitor's browser language is Arabic).

Event: **Friday, Feb 5, 2027 · 6:00 PM (Africa/Cairo) · Tiba Rose Hotel, Lily Hall, Fifth Settlement, New Cairo.**

## Run locally
```bash
node -v            # 18+ (no npm install needed — zero runtime dependencies)
cp .env.example .env   # then fill RESEND_API_KEY (see below)
npm start          # http://localhost:3000/en/  and  /ar/
```
`npm run build` regenerates `en/index.html` and `ar/index.html` from `src/` (the generated files are committed, so deploying needs no build step).

## Project structure
```
index.html              language redirect only
en/index.html           generated English page
ar/index.html           generated Arabic page
src/template.html       ONE shared page template (envelope, hero, details, countdown, RSVP, music)
src/content.en.js       English copy + UI strings
src/content.ar.js       Arabic copy written natively (not translated) + UI strings
build.js                template + content -> en/ and ar/ (also generates wax seal + fairy-light SVG)
assets/css/             fonts.css (self-hosted fonts), invite.css (mobile-first, logical properties for RTL)
assets/js/config.js     event facts: date, time zone, venue, map links  <- edit event details here
assets/js/lib.js        time-zone maths, Google Maps / Google Calendar URLs, .ics generator
assets/js/invite.js     envelope, music, countdown, RSVP form
assets/img/ assets/fonts/ assets/audio/   optimized webp images, woff2 fonts, music (+ LICENSE.md)
api/rsvp.js             serverless function: validates and e-mails the RSVP through Resend
server.js               tiny local server (static + /api/rsvp)
tools/make-music.py     the script that generated the music
tests/run.js            end-to-end test suite (Playwright); TESTING.md = last report
.env.example  vercel.json  package.json
```

## RSVP e-mail — what you must set up (5 minutes)
The form posts to `/api/rsvp`, which sends the e-mail with **Resend**. The API key lives only in a server environment variable; the browser never sees it.
The form shows "success" **only** when Resend answers that it accepted the message; otherwise the guest sees an error and can retry.

1. Create a free account at <https://resend.com> **using `aandd.engagement@gmail.com`** (needed because Resend's no-domain test sender `onboarding@resend.dev` can only deliver to the account owner's address).
2. Resend → *API Keys* → create a key (starts with `re_`).
3. Local: put it in `.env` as `RESEND_API_KEY=...`. Production: add the same variable in your host's settings (Vercel: Project → Settings → Environment Variables).
4. Optional, better deliverability: verify your own domain in Resend and set `RSVP_FROM_EMAIL="Aly & Doaa <rsvp@yourdomain.com>"`. Then mails can go to any `RSVP_TO_EMAIL`.
5. Submit a test RSVP and check the inbox (and Spam the first time).

Email sent: subject **`Aly & Doaa – New Engagement RSVP`**; body = guest full name, attendance, event name, event date, submission date/time (Cairo), invitation language.
Protections: server-side validation, honeypot field, per-IP rate limit, button lock + loading state, and an idempotency key so a retried request never produces two e-mails.

## Deploy (Vercel — recommended, free)
1. Push this folder to GitHub → *Import Project* in Vercel (framework: "Other", no build command, output dir = root).
2. Add the env variables from `.env.example`. Deploy. `api/rsvp.js` becomes `/api/rsvp` automatically.
3. Share `https://<your-domain>/en/` and `https://<your-domain>/ar/`.

Netlify/Cloudflare also work but need the function adapted to their format. A static-only host (GitHub Pages) **cannot** send the RSVP e-mails — it has no server.

## Google Maps
* **Get Directions** opens `https://www.google.com/maps/dir/?api=1&destination=<Tiba Rose Hotel, Fifth Settlement, New Cairo, Egypt>`. On phones this opens the Google Maps app when installed, otherwise the browser.
* **Open the venue pin** opens your supplied link `https://maps.app.goo.gl/xN6MJo2p6iQkAhgF8?g_st=iw` and the same link is inside the calendar event description.
* ⚠️ **Not verified:** the build environment could not reach `maps.app.goo.gl`, so I could not confirm that your short link resolves to the hotel nor read its coordinates, and I did **not** invent any. To pin directions to the exact point: open your link in a browser, copy the `lat,lng` from the long URL (`…/@30.xxxx,31.xxxx…` or `!3d30.xx!4d31.xx`), and set `venue.coords: "30.xxxx,31.xxxx"` in `assets/js/config.js` (then `npm run build`). Until then directions rely on Google resolving the hotel name + area. Please tap both buttons once on your phone before sending.

## Google Calendar
**Add to Calendar** opens Google Calendar's "create event" page pre-filled (title, `Feb 5 2027 18:00–22:00`, `ctz=Africa/Cairo`, location, description with the Maps link); the guest must press *Save* — nothing is added automatically. A `.ics` download (Apple/Outlook) is the fallback.

## Countdown
Targets `2027-02-05 18:00` in `Africa/Cairo` (= 16:00 UTC; Egypt is on UTC+2 in February), calculated with `Intl` so it is correct from any visitor time zone. At zero it shows a message instead of negative numbers.

## Music
`assets/audio/romantic-piano.mp3` — see `assets/audio/LICENSE.md` (original, CC0, synthesized; please audition it). Playback starts on the envelope tap (a user gesture, so browsers allow it). If the browser refuses, a small prompt appears and the control keeps showing *paused* — it never pretends to play. The floating button pauses/resumes; navigation doesn't restart it.

## Editing content
Change wording in `src/content.en.js` / `src/content.ar.js`, event facts in `assets/js/config.js` (+ the visible date/time strings in the content files), then `npm run build`.
Arabic spellings of the venue (`فندق طيبة روز`, `قاعة ليلي`) are transliterations — confirm them with the venue's own signage.
