/* Pure helpers (no DOM). Loaded in the browser and required by build.js / tests. */
(function (root) {
  function pad(n) { return String(n).padStart(2, "0"); }

  /* Offset (ms) of a time zone from UTC at a given instant. */
  function tzOffsetMs(utcMs, tz) {
    var f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    var p = {}; f.formatToParts(new Date(utcMs)).forEach(function (x) { p[x.type] = x.value; });
    var asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return asUtc - Math.floor(utcMs / 1000) * 1000;
  }
  /* "2027-02-05T18:00" interpreted as wall-clock time in tz -> UTC ms. */
  function zonedToUtcMs(local, tz) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
    var guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    var utc = guess - tzOffsetMs(guess, tz);
    utc = guess - tzOffsetMs(utc, tz); // second pass handles DST edges
    return utc;
  }
  function fmtLocal(ms, tz) { // -> 20270205T180000 in tz
    var f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    var p = {}; f.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    return p.year + p.month + p.day + "T" + p.hour + p.minute + p.second;
  }
  function fmtUtc(ms) { var d = new Date(ms); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" +
    pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z"; }

  function eventRange(cfg) {
    var start = zonedToUtcMs(cfg.event.startLocal, cfg.event.timeZone);
    return { start: start, end: start + cfg.event.durationHours * 3600000 };
  }
  function locationText(cfg) { return cfg.venue.name + ", " + cfg.venue.hall + ", " + cfg.venue.area; }

  function directionsUrl(cfg) {
    var dest = cfg.venue.coords ? cfg.venue.coords : cfg.venue.name + ", " + cfg.venue.area;
    var u = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(dest) + "&travelmode=driving";
    if (cfg.venue.placeId) u += "&destination_place_id=" + encodeURIComponent(cfg.venue.placeId);
    return u;
  }
  function calendarDescription(cfg, lang) {
    var intro = lang === "ar" ? "ندعوكم لمشاركتنا فرحتنا بخطوبة علي ودعاء." : "Join us as we celebrate the engagement of Aly & Doaa.";
    return intro + "\n\n" + cfg.venue.name + " – " + cfg.venue.hall + "\n" + cfg.venue.area + "\n\nGoogle Maps: " + cfg.venue.mapsShortLink;
  }
  function googleCalendarUrl(cfg, lang) {
    var r = eventRange(cfg), tz = cfg.event.timeZone;
    var q = new URLSearchParams({
      action: "TEMPLATE",
      text: lang === "ar" ? cfg.event.titleAr : cfg.event.titleEn,
      dates: fmtLocal(r.start, tz) + "/" + fmtLocal(r.end, tz),
      ctz: tz,
      details: calendarDescription(cfg, lang),
      location: locationText(cfg)
    });
    return "https://calendar.google.com/calendar/render?" + q.toString();
  }
  function icsEscape(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function icsFold(line) { // RFC 5545: fold at 75 octets; we fold conservatively by characters
    var out = [], s = line;
    while (s.length > 60) { out.push(s.slice(0, 60)); s = " " + s.slice(60); }
    out.push(s); return out.join("\r\n");
  }
  function icsContent(cfg, lang) {
    var r = eventRange(cfg);
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Aly and Doaa//Engagement Invitation//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT", "UID:engagement-20270205@aly-doaa.invitation", "DTSTAMP:" + fmtUtc(Date.now()),
      "DTSTART:" + fmtUtc(r.start), "DTEND:" + fmtUtc(r.end),
      "SUMMARY:" + icsEscape(lang === "ar" ? cfg.event.titleAr : cfg.event.titleEn),
      "LOCATION:" + icsEscape(locationText(cfg)), "DESCRIPTION:" + icsEscape(calendarDescription(cfg, lang)), "URL:" + cfg.venue.mapsShortLink,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "TRIGGER:-P1D", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
    return lines.map(icsFold).join("\r\n") + "\r\n";
  }
  var api = { tzOffsetMs: tzOffsetMs, zonedToUtcMs: zonedToUtcMs, fmtLocal: fmtLocal, eventRange: eventRange, directionsUrl: directionsUrl,
    googleCalendarUrl: googleCalendarUrl, icsContent: icsContent, locationText: locationText };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.InviteLib = api;
})(typeof self !== "undefined" ? self : this);
