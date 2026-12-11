/* Static build: src/template.html + src/content.<lang>.js -> en/index.html, ar/index.html */
const fs = require("fs"), path = require("path");
const cfg = require("./assets/js/config.js"), lib = require("./assets/js/lib.js");

/* ---- generated SVG: wax seal, fairy lights ---- */
function waxSeal() {
  const pts = [], N = 72;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 45 + 1.6 * Math.sin(a * 5 + 1) + 1.2 * Math.sin(a * 9 + 2) + 0.9 * Math.sin(a * 13);
    pts.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]);
  }
  let d = "M" + pts[0].map(v => v.toFixed(2)).join(" ");
  for (let i = 1; i <= N; i++) {
    const p0 = pts[(i - 1) % N], p1 = pts[i % N];
    const mx = ((p0[0] + p1[0]) / 2).toFixed(2), my = ((p0[1] + p1[1]) / 2).toFixed(2);
    d += ` Q${p0[0].toFixed(2)} ${p0[1].toFixed(2)} ${mx} ${my}`;
  }
  d += "Z";
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" focusable="false">
<defs><radialGradient id="wax" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#e6d3a6"/><stop offset=".55" stop-color="#c3a064"/><stop offset="1" stop-color="#8f6d34"/></radialGradient>
<radialGradient id="waxIn" cx="60%" cy="65%" r="75%"><stop offset="0" stop-color="#b08f55"/><stop offset="1" stop-color="#d4bb88"/></radialGradient></defs>
<path d="${d}" fill="#6f5326" opacity=".35" transform="translate(1.5 2.4)"/>
<path d="${d}" fill="url(#wax)"/>
<circle cx="50" cy="50" r="33" fill="url(#waxIn)" stroke="#f3e5bf" stroke-opacity=".55" stroke-width="1"/>
<circle cx="50" cy="50" r="29.5" fill="none" stroke="#7a5a28" stroke-opacity=".35" stroke-width=".7"/>
<g font-family="'Cormorant Garamond',Georgia,serif" font-style="italic" font-weight="500" text-anchor="middle" font-size="40">
<text x="61" y="63" fill="#f6e9c6" opacity=".8" transform="translate(-.7 -.7)">D</text><text x="61" y="63" fill="#6b4f22" opacity=".75">D</text>
<text x="41" y="63" fill="#f6e9c6" opacity=".85" transform="translate(-.7 -.7)">A</text><text x="41" y="63" fill="#7c5c28">A</text></g></svg>`;
}
function fairyLights(prefix, w, h, swags) {
  const out = []; let id = 0;
  const seg = w / swags;
  let path = "";
  const bulbs = [];
  for (let s = 0; s < swags; s++) {
    const x0 = s * seg, x1 = x0 + seg, sag = h * 0.62;
    path += `M${x0} 2 Q${(x0 + x1) / 2} ${2 + sag * 2} ${x1} 2 `;
    for (let k = 1; k <= 5; k++) {
      const t = k / 6, x = x0 + (x1 - x0) * t, y = 2 + 2 * sag * t * (1 - t) * 2 * 0.5 * 2 / 2 * 1;
      const yy = 2 + (1 - Math.pow(1 - 2 * t, 2)) * sag; // quadratic bezier sag
      bulbs.push([x, yy + 3]);
    }
  }
  const circles = bulbs.map((b, i) => `<g class="bulb" style="animation-delay:${((i * 0.37) % 3).toFixed(2)}s"><circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="9" fill="url(#${prefix}glow)"/><circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="2.1" fill="#fff3cf"/></g>`).join("");
  return `<svg class="lights" viewBox="0 0 ${w} ${h + 16}" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false"><defs><radialGradient id="${prefix}glow"><stop offset="0" stop-color="#ffe9ae" stop-opacity=".95"/><stop offset=".45" stop-color="#f6d58a" stop-opacity=".35"/><stop offset="1" stop-color="#f6d58a" stop-opacity="0"/></radialGradient></defs><path d="${path}" fill="none" stroke="#b8985a" stroke-opacity=".55" stroke-width=".9"/>${circles}</svg>`;
}

const tpl = fs.readFileSync(path.join(__dirname, "src/template.html"), "utf8");
for (const lang of ["en", "ar"]) {
  const c = require(`./src/content.${lang}.js`);
  const vars = Object.assign({}, c, {
    directionsUrl: lib.directionsUrl(cfg).replace(/&/g, "&amp;"),
    calendarUrl: lib.googleCalendarUrl(cfg, lang).replace(/&/g, "&amp;"),
    mapsShortLink: cfg.venue.mapsShortLink.replace(/&/g, "&amp;"),
    sealSvg: waxSeal(),
    fairyLights: fairyLights("e", 800, 56, 4),
    fairyLightsPage: fairyLights("p", 800, 56, 4),
    i18nJson: JSON.stringify(c.js).replace(/</g, "\\u003c")
  });
  const esc = s => String(s).replace(/&(?!amp;|#)/g, "&amp;");
  let html = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (!(k in vars)) throw new Error("Missing template var " + k + " (" + lang + ")");
    const raw = ["names", "sealSvg", "fairyLights", "fairyLightsPage", "i18nJson", "directionsUrl", "calendarUrl", "mapsShortLink"];
    return raw.includes(k) ? vars[k] : String(vars[k]).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  });
  fs.mkdirSync(path.join(__dirname, lang), { recursive: true });
  fs.writeFileSync(path.join(__dirname, lang, "index.html"), html);
  console.log("built", lang, html.length, "bytes");
}
