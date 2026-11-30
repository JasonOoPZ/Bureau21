// Converts source art in Artwork/ into sized WebP files under public/game/.
// Run with: node scripts/build-game-assets.mjs
// Provenance and output sizes are recorded in docs/game-assets.md.
import { existsSync } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const outDir = path.join(root, "public", "game");
const MAX_BYTES = 150 * 1024;

/** Mecha portraits: square, transparent background preserved. */
const MECHAS = [
  { src: "Artwork/Mecha Base Characters/ABSS/ABSSBASEIII.png", out: "mechas/abss-iii.webp" },
  { src: "Artwork/Mecha Base Characters/Centurion G/CentGBaseIII.png", out: "mechas/centurion-iii.webp" },
  { src: "Artwork/Mecha Base Characters/Centurion G/CentGBaseVI.png", out: "mechas/centurion-vi.webp" },
  { src: "Artwork/Mecha Base Characters/Centurion G/CentGBaseVII.png", out: "mechas/centurion-vii.webp" },
  { src: "Artwork/Mecha Base Characters/Centurion G/CentGBaseVIV.png", out: "mechas/centurion-viv.webp" },
  { src: "Artwork/Mecha Base Characters/GR39/GR39VI.png", out: "mechas/gr39-vi.webp" },
  { src: "Artwork/Mecha Base Characters/GR39/GR39VII.png", out: "mechas/gr39-vii.webp" },
  { src: "Artwork/Mecha Base Characters/GR39/GR39VIII.png", out: "mechas/gr39-viii.webp" },
  { src: "Artwork/Mecha Base Characters/GR39/GRVIVV.png", out: "mechas/gr39-vivv.webp" },
];

const MECHA_SIZE = 480;
// The mecha renders were exported with a checkerboard painted into the pixels
// (not real transparency) and a small sparkle watermark in the bottom-right
// corner. The checkerboard is neutral grey while the mechas are strongly
// coloured, so isolateMecha() builds a silhouette from coloured pixels, closes
// small gaps, fills holes (keeping silver/white parts inside the body), and
// makes everything outside it transparent.
const WORK_WIDTH = 1400;
const COLOUR_CHROMA = 12;
const CHECKER_CHROMA = 8;
const CHECKER_MIN_AREA = 300;
const CLOSE_RADIUS = 8;
const OUTLINE_RADIUS = 3;
const OUTLINE_MAX_LUMA = 45;
const WATERMARK_CORNER = 0.1;
// GRVIVV.png carries a light strip along its right edge (~3% of the width).
const EDGE_MARGIN_X = 0.035;
const EDGE_MARGIN_Y = 0.012;

/** Square dilation (grow = true) or erosion of a 0/1 mask, separable. */
function morph(mask, width, height, radius, grow) {
  const pass = (src, horizontal) => {
    const out = new Uint8Array(src.length);
    const len = horizontal ? width : height;
    const lines = horizontal ? height : width;
    for (let line = 0; line < lines; line += 1) {
      for (let i = 0; i < len; i += 1) {
        let hit = grow ? 0 : 1;
        for (let k = Math.max(0, i - radius); k <= Math.min(len - 1, i + radius); k += 1) {
          const v = src[horizontal ? line * width + k : k * width + line];
          if (grow && v) { hit = 1; break; }
          if (!grow && !v) { hit = 0; break; }
        }
        out[horizontal ? line * width + i : i * width + line] = hit;
      }
    }
    return out;
  };
  return pass(pass(mask, true), false);
}

/** Marks every pixel not reachable from the border through empty pixels. */
function fillHoles(mask, width, height) {
  const outside = new Uint8Array(mask.length);
  const stack = [];
  const visit = (p) => {
    if (!mask[p] && !outside[p]) {
      outside[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < width; x += 1) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (stack.length > 0) {
    const p = stack.pop();
    const x = p % width;
    if (x > 0) visit(p - 1);
    if (x < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < width * (height - 1)) visit(p + width);
  }
  return outside.map((o) => (o ? 0 : 1));
}

function findCheckerPockets(body, chroma, luma, width, height) {
  const n = width * height;
  const candidate = (p) => body[p] && chroma[p] <= CHECKER_CHROMA && luma[p] < 115;
  const label = new Int32Array(n).fill(-1);
  const pocket = new Uint8Array(n);
  let next = 0;
  for (let start = 0; start < n; start += 1) {
    if (label[start] !== -1 || !candidate(start)) continue;
    const members = [start];
    label[start] = next;
    let dark = 0;
    let light = 0;
    for (let k = 0; k < members.length; k += 1) {
      const p = members[k];
      if (luma[p] < 40) dark += 1;
      else if (luma[p] > 60) light += 1;
      const x = p % width;
      const neighbours = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width];
      for (const q of neighbours) {
        if (q >= 0 && q < n && label[q] === -1 && candidate(q)) {
          label[q] = next;
          members.push(q);
        }
      }
    }
    const size = members.length;
    if (size >= CHECKER_MIN_AREA && dark >= size * 0.2 && light >= size * 0.2) {
      for (const p of members) pocket[p] = 1;
    }
    next += 1;
  }
  return pocket;
}

async function isolateMecha(file) {
  const { data, info } = await sharp(file)
    .resize({ width: WORK_WIDTH })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const n = width * height;
  const chroma = new Uint8Array(n);
  const luma = new Uint8Array(n);
  const coloured = new Uint8Array(n);
  const cornerX = Math.floor(width * (1 - WATERMARK_CORNER));
  const cornerY = Math.floor(height * (1 - WATERMARK_CORNER * 2));
  const marginX = Math.ceil(width * EDGE_MARGIN_X);
  const marginY = Math.ceil(height * EDGE_MARGIN_Y);
  for (let p = 0; p < n; p += 1) {
    const r = data[p * channels];
    const g = data[p * channels + 1];
    const b = data[p * channels + 2];
    chroma[p] = Math.max(r, g, b) - Math.min(r, g, b);
    luma[p] = (r + g + b) / 3;
    const x = p % width;
    const y = Math.floor(p / width);
    const inCorner = x >= cornerX && y >= cornerY;
    const onEdge = x < marginX || x >= width - marginX || y < marginY || y >= height - marginY;
    coloured[p] = !inCorner && !onEdge && chroma[p] > COLOUR_CHROMA ? 1 : 0;
  }
  // Drop isolated coloured specks, then close gaps and fill the body.
  const opened = morph(morph(coloured, width, height, 1, false), width, height, 1, true);
  const closed = morph(morph(opened, width, height, CLOSE_RADIUS, true), width, height, CLOSE_RADIUS, false);
  const body = fillHoles(closed, width, height);
  // Enclosed pockets of checkerboard (between an arm and the torso, say) are
  // inside the filled body. A connected neutral region whose pixels split
  // between the dark and light squares is checkerboard, not armour.
  const pocket = findCheckerPockets(body, chroma, luma, width, height);
  for (let p = 0; p < n; p += 1) if (pocket[p]) body[p] = 0;
  // Keep the dark ink outline that hugs the body.
  const near = morph(body, width, height, OUTLINE_RADIUS, true);
  for (let p = 0; p < n; p += 1) {
    const keep = body[p] || (near[p] && luma[p] < OUTLINE_MAX_LUMA && chroma[p] < COLOUR_CHROMA);
    if (!keep) data[p * channels + 3] = 0;
  }
  return sharp(data, { raw: { width, height, channels } });
}

/** Station header: a wide crop of the landing art, rendered dimmed by CSS. */
const HEADER = {
  // The landing art ships in PR #11 at public/landing/; before that lands,
  // extract it to .asset-src/ with:
  //   git show origin/feat/station-arrival-showcase:public/landing/station-arrival.webp > .asset-src/station-arrival.webp
  src: existsSync("public/landing/station-arrival.webp")
    ? "public/landing/station-arrival.webp"
    : ".asset-src/station-arrival.webp",
  out: "station-header.webp",
  width: 1440,
  height: 360,
};

async function writeWebp(pipeline, out, quality) {
  const target = path.join(outDir, out);
  await mkdir(path.dirname(target), { recursive: true });
  let q = quality;
  // Step quality down until the file fits the budget.
  for (;;) {
    await pipeline.clone().webp({ quality: q, effort: 6 }).toFile(target);
    const { size } = await stat(target);
    if (size <= MAX_BYTES || q <= 40) {
      console.log(`${out}  q=${q}  ${size} bytes`);
      return;
    }
    q -= 5;
  }
}

async function main() {
  for (const mecha of MECHAS) {
    const keyed = await isolateMecha(path.join(root, mecha.src));
    const trimmed = await keyed.png().toBuffer();
    const pipeline = sharp(trimmed)
      .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 })
      .resize(MECHA_SIZE, MECHA_SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
    await writeWebp(pipeline, mecha.out, 82);
  }

  const header = sharp(path.join(root, HEADER.src)).resize(HEADER.width, HEADER.height, {
    fit: "cover",
    position: "centre",
  });
  await writeWebp(header, HEADER.out, 72);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
