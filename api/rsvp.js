/* POST /api/rsvp — sends the RSVP to the couple's inbox through Resend (https://resend.com).
   Private credentials live ONLY in environment variables (see .env.example). Nothing secret reaches the browser.
   Success (HTTP 200, {ok:true}) is returned ONLY after Resend confirms it accepted the email. */
const RESEND_URL = process.env.RESEND_API_URL || "https://api.resend.com/emails";
const EVENT_NAME = "Aly & Doaa Engagement Celebration";
const EVENT_DATE = "Friday, February 5, 2027 — 6:00 PM (Cairo time)";
const SUBJECT = "Aly & Doaa – New Engagement RSVP";

const hits = new Map(); // best-effort per-instance rate limit
function limited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000, arr = (hits.get(ip) || []).filter(t => now - t < win);
  arr.push(now); hits.set(ip, arr); if (hits.size > 5000) hits.clear();
  return arr.length > 8;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function send(res, status, body) { res.statusCode = status; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", "no-store"); res.end(JSON.stringify(body)); }

module.exports = async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { ok: false, error: "method_not_allowed" }); }

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== "object") return send(res, 400, { ok: false, error: "invalid_body" });

  // Honeypot: bots fill the hidden field. Pretend nothing happened, send nothing.
  if (typeof body.website === "string" && body.website.trim() !== "") return send(res, 200, { ok: true, id: "ignored" });

  const name = typeof body.name === "string" ? body.name.replace(/\s+/g, " ").trim() : "";
  const attending = body.attending;
  const lang = body.lang === "ar" ? "Arabic" : "English";
  if (name.length < 2 || name.length > 80 || !/\p{L}/u.test(name)) return send(res, 400, { ok: false, error: "invalid_name" });
  if (attending !== "yes" && attending !== "no") return send(res, 400, { ok: false, error: "invalid_attendance" });

  const ip = String((req.headers["x-forwarded-for"] || (req.socket && req.socket.remoteAddress) || "unknown")).split(",")[0].trim();
  if (limited(ip)) return send(res, 429, { ok: false, error: "rate_limited" });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) { console.error("[rsvp] RESEND_API_KEY is not set — email NOT sent"); return send(res, 503, { ok: false, error: "not_configured" }); }
  const to = process.env.RSVP_TO_EMAIL || "aandd.engagement@gmail.com";
  const from = process.env.RSVP_FROM_EMAIL || "Aly & Doaa RSVP <onboarding@resend.dev>";

  const status = attending === "yes" ? "Yes, will attend" : "Sorry, cannot attend";
  const submitted = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "full", timeStyle: "medium" }).format(new Date()) + " (Cairo time)";
  const text = [`Guest full name: ${name}`, `Attendance: ${status}`, `Event: ${EVENT_NAME}`, `Event date: ${EVENT_DATE}`, `Submitted: ${submitted}`, `Invitation language: ${lang}`].join("\n");
  const row = (k, v) => `<tr><td style="padding:8px 14px 8px 0;color:#8a6a30;white-space:nowrap">${k}</td><td style="padding:8px 0;color:#3b3329"><strong>${v}</strong></td></tr>`;
  const html = `<div style="font-family:Georgia,serif;max-width:520px"><h2 style="color:#8a6a30;font-weight:normal;margin:0 0 12px">New engagement RSVP</h2><table style="border-collapse:collapse;font-size:15px">` +
    row("Guest full name", esc(name)) + row("Attendance", attending === "yes" ? "✅ " + status : "❌ " + status) + row("Event", esc(EVENT_NAME)) + row("Event date", esc(EVENT_DATE)) + row("Submitted", esc(submitted)) + row("Invitation language", lang) + `</table></div>`;

  const headers = { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" };
  const idem = req.headers["x-idempotency-key"]; // same key on retry => Resend will not send a duplicate
  if (typeof idem === "string" && /^[\w-]{8,64}$/.test(idem)) headers["Idempotency-Key"] = idem;

  let r, data = {};
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
    r = await fetch(RESEND_URL, { method: "POST", headers, body: JSON.stringify({ from, to: [to], subject: SUBJECT, text, html }), signal: ctrl.signal });
    clearTimeout(t);
    data = await r.json().catch(() => ({}));
  } catch (e) { console.error("[rsvp] network error talking to Resend:", e.message); return send(res, 502, { ok: false, error: "send_failed" }); }

  if (r.ok && data && data.id) return send(res, 200, { ok: true, id: data.id });
  console.error("[rsvp] Resend rejected the email:", r.status, data && (data.message || data.name));
  return send(res, 502, { ok: false, error: "send_failed" });
};
