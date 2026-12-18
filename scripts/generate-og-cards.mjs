// Generate 1200x630 Open Graph / Twitter share cards for every case study.
// Output: public/og/case-<slug>.png
//
// Dev-time script. Uses the local Allo subset + Chromium headless screenshot.
// Usage: node scripts/generate-og-cards.mjs

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public/og");
const workDir = join(tmpdir(), "og-cards");
mkdirSync(outDir, { recursive: true });
mkdirSync(workDir, { recursive: true });

// Node 22.18+/26 can import erasable TypeScript directly.
const { allCaseStudies } = await import("../src/data/caseStudies.ts");

const allo = readFileSync(join(root, "src/assets/fonts/AlloVariable-subset.woff2")).toString("base64");
const devanagariPath = "/usr/share/fonts/noto/NotoSansDevanagari-Bold.ttf";
const devanagari = readFileSync(devanagariPath).toString("base64");

const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const patternRows = Array.from({ length: 8 }, () =>
  `<div class="pat-row">${Array.from({ length: 18 }, () => "<span>प्र</span>").join("")}</div>`
).join("");

function cardHtml(c) {
  const isExploration = c.kind === "exploration";
  const kicker = isExploration
    ? `EXPLORATION · ${c.year}`
    : `CASE STUDY · ${c.company} · ${c.year}`;
  const title = c.title;
  const summary = c.cardSummary ?? c.summary;
  const titleSize = title.length > 22 ? 78 : title.length > 16 ? 88 : 98;

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @font-face {
    font-family: "Allo";
    src: url(data:font/woff2;base64,${allo}) format("woff2");
    font-weight: 100 900;
    font-style: normal;
    font-display: block;
  }
  @font-face {
    font-family: "NotoDeva";
    src: url(data:font/ttf;base64,${devanagari}) format("truetype");
    font-weight: 700;
    font-style: normal;
    font-display: block;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 1200px; height: 630px; }
  body {
    position: relative; overflow: hidden;
    background: #0b0b0b; color: #eeeeee;
    font-family: "Allo", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .pattern {
    position: absolute; top: -12px; right: -40px; width: 860px; height: 300px;
    display: flex; flex-direction: column; gap: 0;
    color: #4a1d0c; opacity: 0.58;
    -webkit-mask-image: linear-gradient(115deg, transparent 8%, #000 58%);
    mask-image: linear-gradient(115deg, transparent 8%, #000 58%);
    pointer-events: none;
  }
  .pat-row {
    font-family: "NotoDeva", sans-serif; font-weight: 700; font-size: 31px;
    line-height: 41px; white-space: nowrap; letter-spacing: 0.34em;
  }
  .wordmark {
    position: absolute; top: 48px; left: 60px;
    display: flex; align-items: center; gap: 12px;
    font-weight: 700; font-size: 28px; letter-spacing: -0.02em; color: #eeeeee;
  }
  .wordmark .mark { font-family: "NotoDeva", sans-serif; font-weight: 700; color: #EC5B2B; font-size: 30px; }
  .wordmark .dot { color: #EC5B2B; }
  .body {
    position: absolute; left: 60px; right: 60px; top: 196px;
  }
  .kicker {
    font-size: 17px; font-weight: 700; letter-spacing: 0.2em;
    text-transform: uppercase; color: #EC5B2B;
  }
  h1 {
    margin: 18px 0 0; max-width: 1060px;
    font-size: ${titleSize}px; font-weight: 700; line-height: 1.02;
    letter-spacing: -0.035em; color: #ffffff; text-wrap: balance;
  }
  .summary {
    margin: 22px 0 0; max-width: 900px;
    font-size: 27px; font-weight: 400; line-height: 1.38; color: #a8a8a8;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .site {
    position: absolute; right: 60px; bottom: 42px;
    font-size: 21px; color: #8a8a8a; letter-spacing: -0.01em;
  }
</style>
</head>
<body>
  <div class="pattern">${patternRows}</div>
  <div class="wordmark"><span class="mark">प्र</span><span>prathamesh<span class="dot">.</span></span></div>
  <div class="body">
    <div class="kicker">${esc(kicker)}</div>
    <h1>${esc(title)}</h1>
    <p class="summary">${esc(summary)}</p>
  </div>
  <div class="site">prathamesh.site</div>
</body>
</html>`;
}

for (const c of allCaseStudies) {
  const htmlPath = join(workDir, `${c.slug}.html`);
  const pngPath = join(outDir, `case-${c.slug}.png`);
  writeFileSync(htmlPath, cardHtml(c));
  execFileSync(
    "chromium",
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--window-size=1200,630",
      `--screenshot=${pngPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: "ignore" }
  );
  console.log(`og card: ${c.slug} -> public/og/case-${c.slug}.png`);
}
rmSync(workDir, { recursive: true, force: true });
