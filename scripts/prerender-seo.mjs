// Prerender per-route HTML shells with route-specific SEO metadata.
//
// The SPA is hash-routed in-app, so crawlers/shares landing on real paths
// (/work/<slug>, /outside, /system, /experiments) get static shells carrying the correct
// title, description, canonical, Open Graph/Twitter tags, JSON-LD, and a
// no-JS fallback inside #root (replaced on mount by React). Also emits
// dist/sitemap.xml. Run automatically as the last step of `npm run build`.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const SITE = "https://prathamesh.site";
const PERSON_ID = `${SITE}/#person`;

const read = (p) => readFileSync(join(root, p), "utf8");
const escAttr = (s) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const truncate = (s, n = 160) => {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const cut = t.lastIndexOf(" ", n);
  return t.slice(0, cut > 40 ? cut : n).trim();
};
const field = (win, name) => {
  const m = win.match(new RegExp(`${name}:\\s*"([^"]*)"`));
  return m ? m[1] : "";
};

// --- Route data, extracted from the TS data files (asserted non-empty) ---
const caseSrc = read("src/data/caseStudies.ts");
const orderBlock = caseSrc.match(/CASE_ORDER = \[([\s\S]*?)\];/)?.[1];
if (!orderBlock) throw new Error("CASE_ORDER not found in caseStudies.ts");
const caseSlugs = [...orderBlock.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
const cases = caseSlugs.map((slug) => {
  const i = caseSrc.indexOf(`slug: "${slug}"`);
  if (i < 0) throw new Error(`case study not found: ${slug}`);
  const win = caseSrc.slice(i, i + 900);
  const title = field(win, "title");
  const desc = field(win, "summary") || field(win, "cardSummary");
  if (!title || !desc) throw new Error(`missing title/summary for case ${slug}`);
  const ogImage = `/og/case-${slug}.png`;
  const image = existsSync(join(dist, "." + ogImage)) ? ogImage : "";
  return { slug, title, company: field(win, "company"), desc, image };
});

const buildSrc = read("src/data/buildProjects.ts");
const builds = [...buildSrc.matchAll(/slug: "([a-z0-9-]+)"/g)].map((m) => {
  const win = buildSrc.slice(m.index, m.index + 1800);
  const title = field(win, "title");
  const desc = field(win, "tagline") || field(win, "cardSummary") || field(win, "description");
  if (!title || !desc) throw new Error(`missing title/description for build ${m[1]}`);
  const coverMatch = win.match(/cover: \{ src: "([^"]*)"[^\n]*?w: (\d+), h: (\d+)/);
  const cover = coverMatch ? coverMatch[1] : "";
  const coverW = coverMatch ? Number(coverMatch[2]) : 0;
  const coverH = coverMatch ? Number(coverMatch[3]) : 0;
  return { slug: m[1], title, desc, cover, coverW, coverH };
});

// --- Shell rendering ---
const template = readFileSync(join(dist, "index.html"), "utf8");

function render(route) {
  let html = template;
  const canonical = SITE + route.path;
  const setMeta = (re, val) => {
    if (!re.test(html)) throw new Error(`meta tag not found for ${route.path}: ${re}`);
    html = html.replace(re, val);
  };
  setMeta(/<title>.*?<\/title>/, `<title>${escText(route.title)}</title>`);
  setMeta(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escAttr(route.desc)}" />`);
  setMeta(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escAttr(route.title)}" />`);
  setMeta(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escAttr(route.desc)}" />`);
  setMeta(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonical}" />`);
  setMeta(/<meta property="og:type" content=".*?" \/>/, `<meta property="og:type" content="${route.type}" />`);
  setMeta(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escAttr(route.title)}" />`);
  setMeta(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escAttr(route.desc)}" />`);
  setMeta(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonical}" />`);
  if (route.image) {
    const abs = SITE + route.image;
    const imageType = route.image.endsWith(".webp") ? "image/webp" : "image/png";
    setMeta(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${abs}" />`);
    setMeta(/<meta property="og:image:secure_url" content=".*?" \/>/, `<meta property="og:image:secure_url" content="${abs}" />`);
    setMeta(/<meta property="og:image:type" content=".*?" \/>/, `<meta property="og:image:type" content="${imageType}" />`);
    setMeta(/<meta name="twitter:image" content=".*?" \/>/, `<meta name="twitter:image" content="${abs}" />`);
    if (route.imageWidth && route.imageHeight) {
      setMeta(/<meta property="og:image:width" content=".*?" \/>/, `<meta property="og:image:width" content="${route.imageWidth}" />`);
      setMeta(/<meta property="og:image:height" content=".*?" \/>/, `<meta property="og:image:height" content="${route.imageHeight}" />`);
    }
    if (route.imageAlt) {
      setMeta(/<meta property="og:image:alt" content=".*?" \/>/, `<meta property="og:image:alt" content="${escAttr(route.imageAlt)}" />`);
      setMeta(/<meta name="twitter:image:alt" content=".*?" \/>/, `<meta name="twitter:image:alt" content="${escAttr(route.imageAlt)}" />`);
    }
  }
  const ld = JSON.stringify({ "@context": "https://schema.org", ...route.schema });
  setMeta(
    /<script type="application\/ld\+json" id="seo-jsonld">[\s\S]*?<\/script>/,
    `<script type="application/ld+json" id="seo-jsonld">${ld}</script>`,
  );
  const fallback =
    `<main><h1>${escText(route.h1)}</h1><p>${escText(route.desc)}</p>` +
    `<p><a href="/">Prathamesh Jadhav — UI/UX Designer</a></p></main>`;
  html = html.replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);
  return html;
}

const ogIfExists = (path) => (existsSync(join(dist, "." + path)) ? path : "");

const author = { "@id": PERSON_ID };
const routes = [
  {
    path: "/outside",
    title: "Outside of Work — Prathamesh Jadhav",
    h1: "Outside of Work",
    desc: "Books, films, photography, and things Prathamesh Jadhav watches, reads, photographs, and makes outside of design work.",
    type: "website",
    image: ogIfExists("/og/page-outside.png"),
    imageWidth: 2400,
    imageHeight: 1260,
    imageAlt: "Outside of Work — Prathamesh Jadhav",
    schema: {
      "@type": "WebPage",
      name: "Outside of Work",
      description: "Books, films, photography, and things Prathamesh Jadhav watches, reads, photographs, and makes outside of design work.",
      url: `${SITE}/outside`,
      isPartOf: { "@id": `${SITE}/#website` },
      author,
    },
  },
  {
    path: "/experiments",
    title: "Experiments — Prathamesh Jadhav",
    h1: "Things to play with",
    desc: "Interactive components from Prathamesh Jadhav. Play with one, then copy its source into your own app.",
    type: "website",
    image: ogIfExists("/og/page-experiments.png"),
    imageWidth: 2400,
    imageHeight: 1260,
    imageAlt: "Experiments — Component studies by Prathamesh Jadhav",
    schema: {
      "@type": "WebPage",
      name: "Experiments",
      description: "Interactive components from Prathamesh Jadhav. Play with one, then copy its source into your own app.",
      url: `${SITE}/experiments`,
      isPartOf: { "@id": `${SITE}/#website` },
      author,
    },
  },
  {
    path: "/experiments/confluence",
    title: "Confluence — Experiments | Prathamesh Jadhav",
    h1: "Confluence",
    desc: "Four roots draw inward and lock into one knot. Play with the wheel, then copy Confluence.tsx.",
    type: "website",
    image: ogIfExists("/og/exp-confluence.png"),
    imageWidth: 2400,
    imageHeight: 1260,
    imageAlt: "Confluence — Experiments | Prathamesh Jadhav",
    schema: {
      "@type": "WebPage",
      name: "Confluence",
      description: "Four roots draw inward and lock into one knot. Play with the wheel, then copy Confluence.tsx.",
      url: `${SITE}/experiments/confluence`,
      isPartOf: { "@id": `${SITE}/#website` },
      author,
    },
  },
  {
    path: "/experiments/bookshelf",
    title: "Bookshelf — Experiments | Prathamesh Jadhav",
    h1: "Bookshelf",
    desc: "Fanned book-cover stack paired with a height-locked index and filterable Kindle highlights.",
    type: "website",
    image: ogIfExists("/og/exp-bookshelf.png"),
    imageWidth: 2400,
    imageHeight: 1260,
    imageAlt: "Bookshelf — Experiments | Prathamesh Jadhav",
    schema: {
      "@type": "WebPage",
      name: "Bookshelf",
      description: "Fanned book-cover stack paired with a height-locked index and filterable Kindle highlights.",
      url: `${SITE}/experiments/bookshelf`,
      isPartOf: { "@id": `${SITE}/#website` },
      author,
    },
  },
  {
    path: "/sound",
    title: "Sound lab — Prathamesh Jadhav",
    h1: "Sound lab",
    desc: "Try every portfolio-sound cue, theme, and emphasis — the interface audio playground for this site.",
    type: "website",
    schema: {
      "@type": "WebPage",
      name: "Sound lab",
      description: "Try every portfolio-sound cue, theme, and emphasis — the interface audio playground for this site.",
      url: `${SITE}/sound`,
      isPartOf: { "@id": `${SITE}/#website` },
      author,
    },
  },
  {
    path: "/system",
    title: "The System — Prathamesh Jadhav | Living Design Spec",
    h1: "The system behind this site",
    desc: "The live design system behind this portfolio — colour tokens, type scale, spacing, motion conventions, and components, read from the stylesheet at runtime.",
    type: "website",
    image: ogIfExists("/og/page-system.png"),
    imageWidth: 2400,
    imageHeight: 1260,
    imageAlt: "The system behind this site — Prathamesh Jadhav",
    schema: {
      "@type": "WebPage",
      name: "The system behind this site",
      description: "The live design system behind this portfolio — colour tokens, type scale, spacing, motion conventions, and components, read from the stylesheet at runtime.",
      url: `${SITE}/system`,
      isPartOf: { "@id": `${SITE}/#website` },
      author,
    },
  },
  ...cases.map((c) => {
    const desc = truncate(c.desc);
    return {
      path: `/work/${c.slug}`,
      title: `${c.title} (${c.company}) — Case Study | Prathamesh Jadhav`,
      h1: `${c.title} — ${c.company}`,
      desc,
      type: "article",
      image: c.image,
      imageWidth: c.image ? 2400 : 0,
      imageHeight: c.image ? 1260 : 0,
      imageAlt: `${c.title} — ${c.company}`,
      schema: {
        "@type": "CreativeWork",
        name: c.title,
        headline: c.title,
        description: desc,
        url: `${SITE}/work/${c.slug}`,
        image: c.image ? SITE + c.image : undefined,
        author,
      },
    };
  }),
  ...builds.map((b) => {
    const desc = truncate(b.desc);
    const image = b.cover && existsSync(join(dist, "." + b.cover)) ? b.cover : "";
    return {
      path: `/work/${b.slug}`,
      title: `${b.title} | Prathamesh Jadhav`,
      imageWidth: b.coverW,
      imageHeight: b.coverH,
      imageAlt: `${b.title} project cover`,
      h1: b.title,
      desc,
      type: "website",
      image,
      schema: {
        "@type": "CreativeWork",
        name: b.title,
        description: desc,
        url: `${SITE}/work/${b.slug}`,
        image: image ? SITE + image : undefined,
        author,
      },
    };
  }),
];

for (const route of routes) {
  const dir = join(dist, route.path.slice(1));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), render(route));
}

// --- Sitemap ---
const lastmod = new Date().toISOString().slice(0, 10);
const urls = ["/", ...routes.map((r) => r.path)];
const sitemap =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${lastmod}</lastmod></url>`).join("\n") +
  `\n</urlset>\n`;
writeFileSync(join(dist, "sitemap.xml"), sitemap);

console.log(`prerender-seo: ${routes.length} route shells + sitemap (${urls.length} URLs)`);
