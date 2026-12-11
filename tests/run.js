/* End-to-end checks. Run: node tests/run.js   (needs playwright; chromium emulation only — NOT real devices) */
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const http = require("http"), path = require("path");
const root = path.join(__dirname, "..");
const lib = require("../assets/js/lib.js"), cfg = require("../assets/js/config.js");
const results = []; const log = (ok, name, info) => { results.push({ ok, name, info }); console.log((ok ? "PASS " : "FAIL ") + name + (info ? " — " + info : "")); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function mock(mode) { // fake Resend API; records requests
  const seen = []; const srv = http.createServer((req, res) => { let b = ""; req.on("data", c => b += c); req.on("end", () => {
    seen.push({ headers: req.headers, body: JSON.parse(b || "{}") });
    if (mode === "ok") { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ id: "mock-" + seen.length })); }
    else { res.statusCode = 500; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ message: "boom" })); }
  }); });
  return new Promise(r => srv.listen(0, () => r({ srv, seen, url: "http://127.0.0.1:" + srv.address().port + "/emails" })));
}
function app(port, env) {
  const p = spawn("node", ["server.js"], { cwd: root, env: Object.assign({}, process.env, { PORT: port, RESEND_API_KEY: "", RSVP_TO_EMAIL: "" }, env), stdio: "ignore" });
  return p;
}
async function openInvite(browser, lang, port, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, opts));
  const page = await ctx.newPage(); const errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  page.on("requestfailed", r => errs.push("requestfailed " + r.url()));
  await page.goto(`http://localhost:${port}/${lang}/`, { waitUntil: "networkidle" });
  return { ctx, page, errs };
}
async function openEnvelope(page) { await page.click("#envelope", { force: true }); await page.waitForSelector("#envScreen.is-done", { state: "attached", timeout: 8000 }); await page.waitForTimeout(1300); }

(async () => {
  const mOk = await mock("ok"), mBad = await mock("bad");
  const P1 = 4301, P2 = 4302, P3 = 4303;
  const procs = [app(P1, { RESEND_API_KEY: "re_test_key", RESEND_API_URL: mOk.url }), app(P2, { RESEND_API_KEY: "re_test_key", RESEND_API_URL: mBad.url }), app(P3, {})];
  await sleep(1500);
  const browser = await chromium.launch();
  try {
    /* ---- content + typography + cover ---- */
    for (const lang of ["en", "ar"]) {
      const { ctx, page, errs } = await openInvite(browser, lang, P1);
      const dir = await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]);
      log(dir[0] === lang && dir[1] === (lang === "ar" ? "rtl" : "ltr"), `${lang}: lang/dir attributes`, dir.join("/"));
      const cover = (await page.innerText("#envelope .cover-initials")).replace(/\s+/g, " ").trim();
      const envText = (await page.evaluate(() => { const c = document.querySelector("#envelope").cloneNode(true); c.querySelectorAll("svg").forEach(n => n.remove()); return c.textContent; })).replace(/\s+/g, " ").trim();
      log(cover === "A & D" && !/doaa|دعاء/i.test(envText), `${lang}: envelope cover shows only "A & D"`, JSON.stringify(envText));
      const ff = await page.evaluate(() => { const c = getComputedStyle(document.querySelector(".cover-initials")); return [c.fontFamily, c.fontStyle]; });
      log(/Cormorant/.test(ff[0]) && ff[1] === "italic", `${lang}: cover initials italic serif`, ff.join(" | "));
      const verse = await page.evaluate(() => document.querySelector(".verse-text").textContent.trim());
      log(verse === "رَبَّنَا آتِنَا مِن لَّدُنكَ رَحْمَةً وَهَيِّئْ لَنَا مِنْ أَمْرِنَا رَشَدًا", `${lang}: Quranic verse exact`);
      const html = await page.content();
      log(!/whatsapp|wa\.me/i.test(html), `${lang}: no WhatsApp references`);
      log(errs.length === 0, `${lang}: no console/page errors or failed requests`, errs.join(" ; "));
      /* envelope opens by tap */
      const lockedBefore = await page.evaluate(() => document.body.classList.contains("is-locked"));
      await openEnvelope(page);
      const after = await page.evaluate(() => ({ locked: document.body.classList.contains("is-locked"), inert: document.getElementById("main").hasAttribute("inert"), hidden: document.getElementById("envScreen").hidden, name: getComputedStyle(document.querySelector(".names")).fontFamily + "|" + getComputedStyle(document.querySelector(".names")).fontStyle }));
      log(lockedBefore && !after.locked && !after.inert, `${lang}: envelope tap unlocks page`, JSON.stringify(after));
      log(lang === "en" ? /Cormorant.*\|italic/.test(after.name) : /Aref Ruqaa/.test(after.name), `${lang}: names typeface`, after.name);
      /* directions + calendar */
      const dir2 = await page.getAttribute("#btnDirections", "href"), cal = await page.getAttribute("#btnCalendar", "href");
      log(dir2 === lib.directionsUrl(cfg) && /destination=Tiba%20Rose%20Hotel/.test(dir2) && (await page.getAttribute("#btnDirections", "target")) === "_blank", `${lang}: directions URL`, dir2);
      const u = new URL(cal);
      log(u.host === "calendar.google.com" && u.searchParams.get("dates") === "20270205T180000/20270205T220000" && u.searchParams.get("ctz") === "Africa/Cairo" && u.searchParams.get("details").includes("maps.app.goo.gl/xN6MJo2p6iQkAhgF8") && u.searchParams.get("location") === "Tiba Rose Hotel, Lily Hall, Fifth Settlement, New Cairo, Egypt", `${lang}: Google Calendar URL (18:00-22:00 Africa/Cairo)`, u.searchParams.get("text"));
      const pin = await page.getAttribute("#linkPin", "href"); log(pin === cfg.venue.mapsShortLink, `${lang}: venue pin link is the supplied short link`);
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#linkIcs")]);
      const ics = require("fs").readFileSync(await dl.path(), "utf8");
      log(/DTSTART:20270205T160000Z/.test(ics) && /DTEND:20270205T200000Z/.test(ics), `${lang}: .ics fallback download (16:00Z = 18:00 Cairo)`);
      /* clicking directions opens a new tab to Google Maps (request intercepted, not loaded) */
      await ctx.route(/google\.com\/maps|calendar\.google\.com/, r => r.fulfill({ status: 200, body: "stub" }));
      const [popup] = await Promise.all([ctx.waitForEvent("page"), page.click("#btnDirections")]); log(/google\.com\/maps\/dir/.test(popup.url()), `${lang}: Get Directions opens Google Maps in new tab`, popup.url().slice(0, 90)); await popup.close();
      const [pop2] = await Promise.all([ctx.waitForEvent("page"), page.click("#btnCalendar")]); log(/calendar\.google\.com\/calendar\/render/.test(pop2.url()), `${lang}: Add to Calendar opens Google Calendar in new tab`); await pop2.close();
      /* countdown */
      const exp = Date.UTC(2027, 1, 5, 16, 0, 0);
      const cd = await page.evaluate(() => ["cdD", "cdH", "cdM", "cdS"].map(i => document.getElementById(i).textContent));
      const toNum = s => +s.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
      const shown = toNum(cd[0]) * 86400 + toNum(cd[1]) * 3600 + toNum(cd[2]) * 60 + toNum(cd[3]), real = Math.floor((exp - Date.now()) / 1000);
      log(Math.abs(shown - real) <= 3, `${lang}: countdown matches 2027-02-05 18:00 Cairo`, cd.join(":") + " vs " + real + "s");
      const a = cd[3]; await page.waitForTimeout(1500); const b = await page.textContent("#cdS"); log(a !== b, `${lang}: countdown ticks every second`);
      await ctx.close();
    }
    /* ---- countdown zero / past (clock override) ---- */
    for (const lang of ["en", "ar"]) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage(); await page.clock.install({ time: new Date("2027-02-05T16:00:05Z") });
      await page.goto(`http://localhost:${P1}/${lang}/`); await page.clock.runFor(2000);
      const z = await page.evaluate(() => [document.getElementById("cd").hidden, document.getElementById("cdZero").textContent]);
      log(z[0] && z[1].length > 5, `${lang}: countdown at/after start shows message, no negatives`, z[1]);
      await ctx.close();
      const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p2 = await c2.newPage(); await p2.clock.install({ time: new Date("2027-02-05T15:59:58Z") });
      await p2.goto(`http://localhost:${P1}/${lang}/`); await p2.clock.runFor(3000);
      const zz = await p2.evaluate(() => document.getElementById("cdZero").hidden); log(!zz, `${lang}: countdown flips to message when reaching zero`); await c2.close();
    }
    /* ---- music ---- */
    for (const lang of ["en", "ar"]) {
      const { ctx, page } = await openInvite(browser, lang, P1);
      await openEnvelope(page); await page.waitForTimeout(500);
      const st = await page.evaluate(() => { const a = document.getElementById("bgm"); return { paused: a.paused, t: a.currentTime, pressed: document.getElementById("musicBtn").getAttribute("aria-pressed") }; });
      log(!st.paused && st.pressed === "true", `${lang}: music starts on envelope tap and UI reflects real state`, JSON.stringify(st));
      await page.click("#musicBtn"); await page.waitForTimeout(200);
      const s2 = await page.evaluate(() => [document.getElementById("bgm").paused, document.getElementById("musicBtn").getAttribute("aria-pressed")]);
      log(s2[0] && s2[1] === "false", `${lang}: pause button pauses`);
      await page.click("#musicBtn"); await page.waitForTimeout(300);
      const s3 = await page.evaluate(() => [document.getElementById("bgm").paused, document.getElementById("musicBtn").getAttribute("aria-pressed")]);
      log(!s3[0] && s3[1] === "true", `${lang}: play button resumes`);
      const t1 = await page.evaluate(() => document.getElementById("bgm").currentTime); await page.evaluate(() => document.getElementById("rsvp").scrollIntoView()); await page.waitForTimeout(600);
      const t2 = await page.evaluate(() => [document.getElementById("bgm").currentTime, document.getElementById("bgm").paused]); log(t2[0] >= t1 && !t2[1], `${lang}: music not restarted while scrolling`);
      await ctx.close();
      /* autoplay blocked */
      const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p2 = await c2.newPage();
      await p2.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException("blocked", "NotAllowedError")); }; });
      await p2.goto(`http://localhost:${P1}/${lang}/`, { waitUntil: "networkidle" }); await openEnvelope(p2);
      const bl = await p2.evaluate(() => [document.getElementById("musicToast").hidden, document.getElementById("musicBtn").getAttribute("aria-pressed")]);
      log(!bl[0] && bl[1] === "false", `${lang}: blocked autoplay -> prompt shown, UI NOT pretending to play`, JSON.stringify(bl)); await c2.close();
    }
    /* ---- RSVP ---- */
    for (const lang of ["en", "ar"]) {
      const { ctx, page } = await openInvite(browser, lang, P1); await openEnvelope(page);
      await page.click("#rsvpSubmit"); await page.waitForTimeout(200);
      const v = await page.evaluate(() => [!document.getElementById("errName").hidden, !document.getElementById("errAttend").hidden]);
      const n0 = mOk.seen.length; log(v[0] && v[1] && mOk.seen.length === n0, `${lang}: empty submission blocked with messages, nothing sent`);
      const before = mOk.seen.length;
      await page.fill("#rsvpName", lang === "ar" ? "محمد أحمد" : "Sara Hassan"); await page.check('input[value="yes"]', { force: true });
      await page.click("#rsvpSubmit"); await page.click("#rsvpSubmit", { force: true }).catch(() => {}); // double tap
      await page.waitForSelector("#rsvpDone:not([hidden])", { timeout: 8000 });
      await sleep(300);
      const sent = mOk.seen.slice(before);
      log(sent.length === 1, `${lang}: RSVP -> exactly one email request (double-tap safe)`, "requests=" + sent.length);
      const em = sent[0] && sent[0].body;
      log(em && em.subject === "Aly & Doaa – New Engagement RSVP" && em.to[0] === "aandd.engagement@gmail.com" && em.text.includes("Guest full name: " + (lang === "ar" ? "محمد أحمد" : "Sara Hassan")) && /Attendance: Yes/.test(em.text) && /Event date: Friday, February 5, 2027/.test(em.text) && /Submitted: /.test(em.text) && /Aly & Doaa Engagement Celebration/.test(em.text) && sent[0].headers.authorization === "Bearer re_test_key" && sent[0].headers["idempotency-key"], `${lang}: email subject/recipient/body/auth/idempotency`, em && em.subject);
      const msg = await page.textContent("#doneText"); log(msg.length > 10, `${lang}: success message shown only after server confirmed`, msg);
      const secret = await page.evaluate(() => document.documentElement.outerHTML.includes("re_test_key") || [...document.scripts].some(s => s.textContent.includes("RESEND"))); log(!secret, `${lang}: no secrets in frontend`);
      await ctx.close();
    }
    for (const [label, port] of [["email service rejects (500)", P2], ["no API key configured", P3]]) {
      const { ctx, page } = await openInvite(browser, "en", port); await openEnvelope(page);
      await page.fill("#rsvpName", "Omar Test"); await page.check('input[value="no"]', { force: true }); await page.click("#rsvpSubmit");
      await page.waitForSelector("#formError:not([hidden])", { timeout: 8000 });
      const r = await page.evaluate(() => [document.getElementById("rsvpDone").hidden, document.getElementById("formError").textContent, document.getElementById("rsvpSubmit").disabled]);
      log(r[0] && r[1].length > 10 && !r[2], `RSVP ${label}: error shown, NO success, form re-enabled`, r[1]); await ctx.close();
    }
    /* network failure */
    { const { ctx, page } = await openInvite(browser, "ar", P1); await openEnvelope(page); await page.route("**/api/rsvp", r => r.abort());
      await page.fill("#rsvpName", "منى"); await page.check('input[value="yes"]', { force: true }); await page.click("#rsvpSubmit"); await page.waitForSelector("#formError:not([hidden])");
      log(await page.evaluate(() => document.getElementById("rsvpDone").hidden), "ar: network failure -> error, no success"); await ctx.close(); }
    /* loading state visible */
    { const { ctx, page } = await openInvite(browser, "en", P1); await openEnvelope(page); await page.route("**/api/rsvp", async r => { await sleep(900); r.continue(); });
      await page.fill("#rsvpName", "Layla Test"); await page.check('input[value="yes"]', { force: true }); await page.click("#rsvpSubmit"); await page.waitForTimeout(250);
      const ld = await page.evaluate(() => [document.getElementById("rsvpSubmit").disabled, document.getElementById("rsvpSubmitLabel").textContent]); log(ld[0] && /Sending/.test(ld[1]), "en: loading state while submitting", ld.join(" ")); await ctx.close(); }
    /* server validation direct */
    { const r = await fetch(`http://localhost:${P1}/api/rsvp`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "", attending: "yes" }) }); log(r.status === 400, "API rejects empty name server-side", "status " + r.status);
      const r2 = await fetch(`http://localhost:${P1}/api/rsvp`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Bot", attending: "yes", website: "spam" }) }); const n = mOk.seen.length; log(r2.status === 200 && mOk.seen.length === n, "API honeypot sends nothing"); }
    /* ---- layout: overflow at all widths ---- */
    for (const w of [375, 390, 430, 768, 1366]) for (const lang of ["en", "ar"]) {
      const { ctx, page } = await openInvite(browser, lang, P1, { viewport: { width: w, height: w >= 768 ? 900 : 800 }, isMobile: w < 768 });
      const closed = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await openEnvelope(page); await page.evaluate(() => document.querySelectorAll(".reveal").forEach(n => n.classList.add("is-in"))); await page.waitForTimeout(900);
      const o = await page.evaluate(() => { const bad = []; document.querySelectorAll("main *").forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest(".arch-base,.arch-flowers,.arch-leg")) bad.push(e.className || e.tagName); }); return { sw: document.documentElement.scrollWidth - innerWidth, bad: bad.slice(0, 5) }; });
      const small = await page.evaluate(() => [...document.querySelectorAll("button,a.btn,.choice-box,input[type=text],.music-btn")].filter(e => e.offsetParent !== null && !e.closest(".hp")).map(e => e.getBoundingClientRect()).filter(r => r.height < 44 || r.width < 44).length);
      await page.screenshot({ path: path.join(root, "tests", "screens", `${lang}-${w}.png`), fullPage: true }).catch(() => {});
      log(closed <= 0 && o.sw <= 0 && o.bad.length === 0, `layout ${lang} @${w}: no horizontal overflow`, `closed=${closed} open=${o.sw} offenders=${o.bad}`);
      log(small === 0, `layout ${lang} @${w}: tap targets >= 44px`, "small=" + small); await ctx.close();
    }
  } finally { await browser.close(); procs.forEach(p => p.kill()); mOk.srv.close(); mBad.srv.close(); }
  const fails = results.filter(r => !r.ok); console.log(`\n${results.length - fails.length}/${results.length} passed`); require("fs").writeFileSync(path.join(root, "tests", "last-run.json"), JSON.stringify(results, null, 1)); process.exit(fails.length ? 1 : 0);
})();
