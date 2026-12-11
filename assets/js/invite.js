/* Aly & Doaa invitation — behaviour. Vanilla JS, no dependencies. */
(function () {
  "use strict";
  var cfg = window.INVITE_CONFIG, lib = window.InviteLib;
  var LANG = document.documentElement.lang === "ar" ? "ar" : "en";
  var T = {}; try { T = JSON.parse(document.getElementById("i18n").textContent); } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var nf = (function () { try { return new Intl.NumberFormat(LANG === "ar" ? "ar-EG" : "en-US", { useGrouping: false }); } catch (e) { return { format: String }; } })();
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  /* ---------------- links: directions + calendar ---------------- */
  var dirBtn = $("btnDirections"), calBtn = $("btnCalendar"), icsLink = $("linkIcs");
  dirBtn.href = lib.directionsUrl(cfg);
  calBtn.href = lib.googleCalendarUrl(cfg, LANG);
  var icsUrl = null;
  function makeIcs() {
    try {
      var blob = new Blob([lib.icsContent(cfg, LANG)], { type: "text/calendar;charset=utf-8" });
      if (icsUrl) URL.revokeObjectURL(icsUrl);
      icsUrl = URL.createObjectURL(blob); icsLink.href = icsUrl;
    } catch (e) { icsLink.hidden = true; }
  }
  makeIcs();
  /* Plain <a target="_blank" rel="noopener"> links: real user clicks are never popup-blocked, and mobile OSes can hand them to the Maps / Calendar apps. */

  /* ---------------- countdown ---------------- */
  var target = lib.eventRange(cfg).start;
  var el = { d: $("cdD"), h: $("cdH"), m: $("cdM"), s: $("cdS") }, lastMin = -1, cdTimer = null;
  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function tick() {
    var diff = Math.max(0, target - Date.now());
    var total = Math.floor(diff / 1000);
    var d = Math.floor(total / 86400), h = Math.floor(total % 86400 / 3600), m = Math.floor(total % 3600 / 60), s = total % 60;
    var two = function (n) { return LANG === "ar" ? nf.format(n) : pad2(n); };
    el.d.textContent = nf.format(d); el.h.textContent = two(h); el.m.textContent = two(m); el.s.textContent = two(s);
    var minKey = Math.floor(total / 60);
    if (minKey !== lastMin) {
      lastMin = minKey;
      var u = T.unitsAria || {};
      $("cdSr").textContent = (T.cdAria || "") + [nf.format(d) + " " + u.d, nf.format(h) + " " + u.h, nf.format(m) + " " + u.m].join(LANG === "ar" ? "، " : ", ");
    }
    if (diff === 0) { $("cd").hidden = true; var z = $("cdZero"); z.textContent = T.cdZero || ""; z.hidden = false; clearInterval(cdTimer); }
  }
  tick(); cdTimer = setInterval(tick, 1000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });

  /* ---------------- music ---------------- */
  var audio = $("bgm"), mBtn = $("musicBtn"), mWrap = $("musicWrap"), toast = $("musicToast");
  var userPaused = false, resumeAfterHidden = false, toastTimer = null, fadeTimer = null;
  function setUi(playing) {
    mBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    mBtn.setAttribute("aria-label", playing ? T.musicPause : T.musicPlay);
  }
  function showToast(on) {
    clearTimeout(toastTimer);
    toast.textContent = T.musicPrompt || ""; toast.hidden = !on;
    if (on) toastTimer = setTimeout(function () { toast.hidden = true; }, 14000);
  }
  audio.addEventListener("playing", function () { setUi(true); showToast(false); });
  audio.addEventListener("pause", function () { setUi(false); });
  audio.addEventListener("error", function () { setUi(false); });
  function fadeIn() {
    clearInterval(fadeTimer); audio.volume = 0; var v = 0;
    fadeTimer = setInterval(function () { v = Math.min(0.6, v + 0.03); try { audio.volume = v; } catch (e) {} if (v >= 0.6) clearInterval(fadeTimer); }, 150);
  }
  function startMusic() { // must run inside a user gesture (iOS Safari)
    var p; try { p = audio.play(); } catch (e) { showToast(true); return; }
    if (p && p.then) p.then(function () { fadeIn(); }, function () { setUi(false); showToast(true); });
  }
  mBtn.addEventListener("click", function () {
    if (audio.paused) { userPaused = false; var p = audio.play(); if (p && p.then) p.then(fadeIn, function () { setUi(false); showToast(true); }); }
    else { userPaused = true; audio.pause(); }
    showToast(false);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { if (!audio.paused) { resumeAfterHidden = true; audio.pause(); } }
    else if (resumeAfterHidden && !userPaused) { resumeAfterHidden = false; var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else resumeAfterHidden = false;
  });
  /* pause() on hide fires "pause" -> UI shows paused; it flips back on resume ("playing"). */

  /* ---------------- envelope ---------------- */
  var screen = $("envScreen"), env = $("envelope"), main = $("main"), opened = false;
  function reveal() {
    document.body.classList.remove("is-locked");
    main.removeAttribute("inert");
    window.scrollTo(0, 0);
    main.querySelectorAll(".hero .reveal").forEach(function (n, i) { n.style.setProperty("--d", (0.12 * i).toFixed(2) + "s"); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { main.classList.add("is-in"); }); });
    mWrap.hidden = false;
    try { main.focus({ preventScroll: true }); } catch (e) {}
    setupScrollReveal();
  }
  function openEnvelope() {
    if (opened) return; opened = true;
    startMusic();
    env.setAttribute("aria-disabled", "true");
    screen.classList.add("is-opening");
    var t1 = reduceMotion ? 50 : 1000, t2 = reduceMotion ? 120 : 2500, t3 = reduceMotion ? 300 : 3700;
    setTimeout(function () { screen.classList.add("is-letter"); }, t1);
    setTimeout(function () { screen.classList.add("is-done"); reveal(); }, t2);
    setTimeout(function () { screen.setAttribute("hidden", ""); }, t3);
  }
  env.addEventListener("click", openEnvelope);

  /* scroll reveal for sections below the fold */
  function setupScrollReveal() {
    var items = document.querySelectorAll(".section .reveal");
    if (!("IntersectionObserver" in window)) { items.forEach(function (n) { n.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (n) { io.observe(n); });
  }

  /* ---------------- RSVP ---------------- */
  var form = $("rsvpForm"), nameIn = $("rsvpName"), submit = $("rsvpSubmit"), submitLbl = $("rsvpSubmitLabel");
  var errName = $("errName"), errAttend = $("errAttend"), formError = $("formError"), done = $("rsvpDone");
  var submitting = false, attempt = { sig: "", key: "" };
  function uuid() { try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {} return "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8); }
  function setErr(node, msg) { node.textContent = msg || ""; node.hidden = !msg; }
  function attendingValue() { var r = form.querySelector('input[name="attending"]:checked'); return r ? r.value : ""; }
  function validate() {
    var name = nameIn.value.replace(/\s+/g, " ").trim(), ok = true;
    var bad = name.length < 2 || name.length > 80 || !/[\p{L}]/u.test(name);
    nameIn.setAttribute("aria-invalid", bad ? "true" : "false"); setErr(errName, bad ? T.errName : ""); if (bad) ok = false;
    var a = attendingValue(); setErr(errAttend, a ? "" : T.errAttend); if (!a) ok = false;
    if (!ok) { (bad ? nameIn : form.querySelector('input[name="attending"]')).focus(); }
    return ok ? { name: name, attending: a } : null;
  }
  function showDone(name, attending, already) {
    form.hidden = true; done.hidden = false;
    var yes = attending === "yes";
    $("doneTitle").textContent = already ? "" : (yes ? T.okYesTitle : T.okNoTitle).replace("{name}", name);
    $("doneText").textContent = already ? T.already : (yes ? T.okYes : T.okNo);
    if (already) $("doneTitle").hidden = true; else $("doneTitle").hidden = false;
    $("rsvpAgain").textContent = T.again; done.focus();
  }
  $("rsvpAgain").addEventListener("click", function () {
    store("rsvp-done", ""); done.hidden = true; form.hidden = false; nameIn.focus();
  });
  if (store("rsvp-done")) { /* quiet note only; form stays reachable through the button */ showDone("", "yes", true); }
  [nameIn].forEach(function (n) { n.addEventListener("input", function () { setErr(errName, ""); n.removeAttribute("aria-invalid"); formError.hidden = true; }); });
  form.addEventListener("change", function () { setErr(errAttend, ""); formError.hidden = true; });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (submitting) return;                       // blocks double taps / Enter spam
    formError.hidden = true;
    var data = validate(); if (!data) return;
    var sig = data.name + "|" + data.attending;
    if (attempt.sig !== sig) attempt = { sig: sig, key: uuid() }; // same payload retried => same idempotency key
    submitting = true; submit.disabled = true; submit.setAttribute("aria-busy", "true"); form.classList.add("is-sending"); submitLbl.textContent = T.sending;
    var ctrl = ("AbortController" in window) ? new AbortController() : null, to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 25000);
    fetch(cfg.rsvp.endpoint, {
      method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Idempotency-Key": attempt.key },
      body: JSON.stringify({ name: data.name, attending: data.attending, lang: LANG, website: $("rsvpWebsite").value }),
      signal: ctrl ? ctrl.signal : undefined, credentials: "same-origin"
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) { return { res: res, j: j }; });
    }).then(function (r) {
      if (r.res.ok && r.j && r.j.ok === true) {           // success ONLY on server-confirmed delivery
        store("rsvp-done", "1"); attempt = { sig: "", key: "" };
        showDone(data.name, data.attending, false);
      } else {
        var code = r.j && r.j.error, msg = T.errGeneric;
        if (r.res.status === 429) msg = T.errRate; else if (r.res.status === 503 || code === "not_configured") msg = T.errUnavailable;
        formError.textContent = msg; formError.hidden = false;
      }
    }).catch(function () {
      formError.textContent = T.errGeneric; formError.hidden = false;
    }).then(function () {
      clearTimeout(to); submitting = false; submit.disabled = false; submit.removeAttribute("aria-busy"); form.classList.remove("is-sending"); submitLbl.textContent = T.send;
    });
  });
})();
