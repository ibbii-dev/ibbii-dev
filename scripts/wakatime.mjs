// Renders themed (dark/light) WakaTime coding-time cards from a public WakaTime profile.
// Usage: node scripts/wakatime.mjs <wakatime-user-id-or-username> <outDir>
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const [user = "b912cf44-c8dd-4833-a3f1-ab3dd9d060f0", outDir = "dist"] = process.argv.slice(2);

const THEMES = {
  dark: {
    bg: "#0d1117", border: "#30363d", title: "#f0f6fc", text: "#c9d1d9",
    muted: "#7d8590", track: "#21262d", accent: "#58a6ff",
  },
  light: {
    bg: "#ffffff", border: "#d0d7de", title: "#1f2328", text: "#1f2328",
    muted: "#656d76", track: "#eaeef2", accent: "#0969da",
  },
};

const BAR_COLORS = ["#2f81f7", "#8b5cf6", "#3fb950", "#54c5f8", "#f778ba"];

async function getStats() {
  try {
    const res = await fetch(`https://wakatime.com/api/v1/users/@${user}/stats/last_7_days`, {
      headers: { "User-Agent": "profile-wakatime-card" },
    });
    if (!res.ok) throw new Error(`WakaTime responded ${res.status}`);
    return (await res.json()).data ?? {};
  } catch (err) {
    console.warn(`Could not read WakaTime stats: ${err.message}`);
    return {};
  }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function render(t, stats) {
  const W = 1200, H = 250;
  const langs = (stats.languages ?? []).filter((l) => l.total_seconds > 0).slice(0, 5);
  const total = stats.human_readable_total || "";
  const avg = stats.human_readable_daily_average || "";
  const hasData = langs.length > 0 && total;

  let right;
  if (hasData) {
    right = langs.map((l, i) => {
      const y = 52 + i * 38;
      const w = Math.max(6, Math.round((l.percent / 100) * 360));
      return `
    <text x="560" y="${y + 13}" class="lang">${esc(l.name)}</text>
    <rect x="700" y="${y}" width="360" height="12" rx="6" fill="${t.track}"/>
    <rect class="bar" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="700" y="${y}" width="${w}" height="12" rx="6" fill="${BAR_COLORS[i % BAR_COLORS.length]}"/>
    <text x="1170" y="${y + 12}" class="pct" text-anchor="end">${l.percent.toFixed(1)}%</text>`;
    }).join("");
  } else {
    right = `
    <g transform="translate(810 110)">
      <circle r="22" fill="none" stroke="${t.track}" stroke-width="5"/>
      <path class="spin" d="M0,-22 a22,22 0 0 1 22,22" fill="none" stroke="url(#accent)" stroke-width="5" stroke-linecap="round"/>
    </g>
    <text x="810" y="172" class="lang" text-anchor="middle">Warming up</text>
    <text x="810" y="196" class="sub" text-anchor="middle">Language stats appear after the first coding sessions.</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="accent" x1="0" x2="1">
      <stop offset="0" stop-color="#2f81f7"/>
      <stop offset="1" stop-color="#8b5cf6"/>
    </linearGradient>
  </defs>
  <style>
    text { font-family: 'Segoe UI', Inter, -apple-system, 'Helvetica Neue', Arial, sans-serif; }
    .label { font-size: 12px; font-weight: 700; letter-spacing: 3px; fill: ${t.accent}; }
    .big { font-size: 38px; font-weight: 800; fill: ${t.title}; }
    .sub { font-size: 14px; fill: ${t.muted}; }
    .lang { font-size: 15px; font-weight: 600; fill: ${t.text}; }
    .pct { font-family: 'JetBrains Mono', Consolas, 'SF Mono', Menlo, monospace; font-size: 13px; fill: ${t.muted}; }
    .bar { animation: grow 1.2s ease-out both; transform-box: fill-box; transform-origin: left; }
    @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    .spin { animation: spin 1.4s linear infinite; transform-origin: 0 0; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="${t.bg}" stroke="${t.border}"/>
  <rect x="0" y="${H - 3}" width="${W}" height="3" fill="url(#accent)" rx="1.5"/>

  <text x="48" y="58" class="label">CODING TIME · LAST 7 DAYS</text>
  <text x="48" y="118" class="big">${esc(hasData ? total : "Just getting started")}</text>
  <text x="48" y="150" class="sub">${esc(hasData ? `${avg} daily average` : "Tracked automatically with WakaTime")}</text>
  <g transform="translate(48 188)">
    <rect width="150" height="28" rx="14" fill="#2f81f7" fill-opacity=".1"/>
    <text x="75" y="19" text-anchor="middle" font-size="12" font-weight="600" fill="${t.accent}">powered by WakaTime</text>
  </g>
  <rect x="510" y="40" width="1" height="${H - 80}" fill="${t.border}"/>
${right}
</svg>
`;
}

const stats = await getStats();
mkdirSync(outDir, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) {
  writeFileSync(join(outDir, `wakatime-${name}.svg`), render(theme, stats));
}
console.log(`Wrote WakaTime cards (${(stats.languages ?? []).length} languages, total: ${stats.human_readable_total || "none yet"})`);
