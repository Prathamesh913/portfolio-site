// Optimize portfolio media with ImageMagick (dev-time, run manually).
//
// - Converts remaining PNG/JPEG photography and UI screenshots to WebP.
// - Resizes oversized originals (outside-of-work photos/books, gallery plates).
// - Generates small responsive variants used by src/lib/responsive.ts:
//     case-studies + gallery: 640w, 1024w
//     blogs + build covers: 640w
//     outside-of-work photos: 480w
//
// Already-converted WebP files are kept; missing variants are generated.
// Requires `magick` on PATH. Usage: node scripts/optimize-media.mjs

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readdirSync, rmSync, statSync, unlinkSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mediaDir = join(root, "public/media");

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
  );

const magick = (args) =>
  execFileSync("magick", args, { maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

const dims = (file) =>
  execFileSync("magick", ["identify", "-format", "%w %h", file], { encoding: "utf8" })
    .trim()
    .split(/\s+/)
    .map(Number);

const VARIANT_RE = /-\d+w\.webp$/;

function ruleFor(rel) {
  if (VARIANT_RE.test(rel)) return null;
  if (rel.startsWith("blogs/")) {
    if (rel.endsWith(".gif")) return null;
    return { resize: null, quality: 84, variants: [640], screenshot: false };
  }
  if (rel.startsWith("build/")) {
    return { resize: null, quality: 88, variants: [640], screenshot: false };
  }
  if (rel.startsWith("case-studies/")) {
    return { resize: null, quality: 85, variants: [640, 1024], screenshot: true };
  }
  if (rel.startsWith("gallery/")) {
    return { resize: "2048x>", quality: 85, variants: [640, 1024], screenshot: true };
  }
  if (rel.startsWith("outside-of-work/photos/")) {
    return { resize: "1600x1600>", quality: 80, variants: [480], screenshot: false };
  }
  if (rel.startsWith("outside-of-work/books/")) {
    return { resize: "x900>", quality: 84, variants: [], screenshot: false };
  }
  if (rel.startsWith("outside-of-work/youtube/")) {
    return { resize: null, quality: 80, variants: [], screenshot: false };
  }
  return null;
}

let before = 0;
let after = 0;
let converted = 0;
let variantsMade = 0;

for (const file of walk(mediaDir)) {
  const rel = relative(mediaDir, file).split("\\").join("/");
  const rule = ruleFor(rel);
  if (!rule) continue;

  let fullPath = file;
  const raster = /\.(png|jpe?g)$/i.test(file);
  if (raster) {
    before += statSync(file).size;
    const resizeArgs = rule.resize ? ["-resize", rule.resize] : [];
    const outPath = file.replace(/\.(png|jpe?g)$/i, ".webp");

    if (rule.screenshot) {
      const tmpA = join(tmpdir(), `optimize-${process.pid}-a.webp`);
      const tmpB = join(tmpdir(), `optimize-${process.pid}-b.webp`);
      magick([file, ...resizeArgs, "-quality", String(rule.quality), tmpA]);
      magick([file, ...resizeArgs, "-define", "webp:lossless=true", tmpB]);
      const pick = statSync(tmpB).size < statSync(tmpA).size ? tmpB : tmpA;
      copyFileSync(pick, outPath);
      rmSync(tmpA, { force: true });
      rmSync(tmpB, { force: true });
    } else {
      magick([file, ...resizeArgs, "-quality", String(rule.quality), outPath]);
    }

    if (existsSync(file) && file !== outPath) unlinkSync(file);
    after += statSync(outPath).size;
    converted += 1;
    fullPath = outPath;
  }

  const [srcW, srcH] = dims(fullPath);
  for (const width of rule.variants) {
    if (srcW <= width) continue;
    const variantPath = fullPath.replace(/\.webp$/i, `-${width}w.webp`);
    if (existsSync(variantPath)) continue;
    const height = Math.round((srcH * width) / srcW);
    magick([fullPath, "-resize", `${width}x${height}`, "-quality", "80", variantPath]);
    variantsMade += 1;
  }
}

console.log(
  `optimize-media: converted ${converted} files, ${variantsMade} variants; ` +
    `originals ${(before / 1024 / 1024).toFixed(1)} MB -> ${(after / 1024 / 1024).toFixed(1)} MB`
);
