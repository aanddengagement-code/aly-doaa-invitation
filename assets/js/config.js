/* Single source of truth for event facts. Used by build.js (static hrefs) and by the browser. */
(function (root) {
  var cfg = {
    couple: { en: "Aly & Doaa" },
    event: {
      titleEn: "Aly & Doaa Engagement Celebration",
      titleAr: "حفل خطوبة علي ودعاء",
      startLocal: "2027-02-05T18:00",   // wall-clock time in the event time zone
      timeZone: "Africa/Cairo",
      durationHours: 4
    },
    venue: {
      name: "Tiba Rose Hotel",
      hall: "Lily Hall",
      area: "Fifth Settlement, New Cairo, Egypt",
      /* Supplied by the couple. Shown as "venue pin" and included in the calendar description. */
      mapsShortLink: "https://maps.app.goo.gl/xN6MJo2p6iQkAhgF8?g_st=iw",
      /* Directions destination. VERIFIED coordinates could not be resolved from the build sandbox
         (maps.app.goo.gl was unreachable), so by default directions use the exact venue address text.
         To pin the exact point: open the short link, copy the "lat,lng" from the long URL, and set
         coords below, e.g. coords: "30.0123,31.4567".  See README -> "Google Maps". */
      coords: "",
      placeId: ""
    },
    rsvp: { endpoint: "/api/rsvp" }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = cfg; else root.INVITE_CONFIG = cfg;
})(typeof self !== "undefined" ? self : this);
