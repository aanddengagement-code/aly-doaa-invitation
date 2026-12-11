# Testing report

Run: `node tests/run.js` — **82 / 82 automated checks passed** (Chromium via Playwright, mobile emulation; raw results in `tests/last-run.json`, full-page screenshots in `tests/screens/`). RSVP e-mail delivery was tested against a **mock** of the Resend API, not the real one.

## A. Fully tested (automated, passing)
| Feature | What was verified |
|---|---|
| EN / AR pages | `lang`/`dir` correct; no console errors, page errors or failed requests; no WhatsApp references |
| Envelope cover | Visible text is only **A & D**, italic Cormorant serif; Doaa's name absent; tap opens and unlocks the page |
| Typography | English names = Cormorant Garamond italic; Arabic names = Aref Ruqaa |
| Quranic verse | Exact string, present in both pages, no translation |
| Directions | Button href is the Google Maps `dir` URL (encoded hotel name + area), `target=_blank`; click opens a new tab to `google.com/maps/dir` |
| Calendar | Opens `calendar.google.com/calendar/render` with `dates=20270205T180000/20270205T220000`, `ctz=Africa/Cairo`, location, Maps link in description; `.ics` fallback downloads with 16:00Z–20:00Z |
| Countdown | Equals time to 2027-02-05 18:00 Cairo (±3 s), ticks each second; with the clock set to start time / one second before, shows the message and never negatives (EN + AR, Arabic-Indic digits in AR) |
| Music | Starts on envelope tap; play/pause toggles; UI state follows the real `<audio>` state; not restarted by scrolling; when `play()` is blocked the prompt shows and the button stays "paused" |
| RSVP | Empty form blocked (nothing sent); one valid submit (incl. double tap) → exactly one provider request with subject `Aly & Doaa – New Engagement RSVP`, to `aandd.engagement@gmail.com`, Bearer key, idempotency key, body with name / attendance / event / event date / submitted time; success shown only after the server confirmed; error shown (no success, form re-enabled) when the provider returns 500, when no API key is configured, and on network failure; loading state visible; server rejects empty name; honeypot sends nothing; no secrets in page source |
| Mobile layout | At 375, 390, 430, 768, 1366 px in both languages: no horizontal overflow (envelope closed and page open), no element outside the viewport, every button/input/radio ≥ 44 px |

## B. Emulation only — still needs a real device
Chromium device emulation is **not** iPhone Safari / iPhone Chrome / Android Chrome. Please check on real phones: envelope 3D flap animation in Safari, music starting on the first tap (iOS), Google Maps/Calendar app hand-off, `.ics` opening in iOS Calendar, safe-area spacing around the music button, and Arabic font rendering.

## C. Waiting for external setup
* **Real e-mail delivery**: needs `RESEND_API_KEY` (README → "RSVP e-mail"). Until then the form correctly shows the "service not available" error instead of success. After deploying, submit one real RSVP and confirm it reaches `aandd.engagement@gmail.com`.
* **Google Maps destination**: `maps.app.goo.gl` could not be opened from the build environment, so the link was **not verified** and coordinates were **not obtained**; see README → "Google Maps" (one-line `coords` setting).
* **Music**: synthesized original track — technically checked, not listened to by me. Please audition it.
* Arabic venue/hall transliterations (`فندق طيبة روز`, `قاعة ليلي`) need your confirmation.
