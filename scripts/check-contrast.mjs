// Contrast floor for the game UI, run as part of `npm run lint`.
//
// Fails when any source file under src/ uses 8px or 9px text, or slate-600
// text (too dim on the dark panels). Use text-[10px] or larger and slate-400
// or lighter, or the ink tokens (text-ink, text-ink-muted, text-ink-faint).
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");

// Owned by another workstream and still below the floor. Remove an entry once
// that file is brought up to it.
const ALLOWLIST = new Set(["src/components/game/bank-client.tsx"]);

const RULES = [
  { pattern: /text-\[(8|9)px\]/g, message: "text below 10px" },
  { pattern: /(^|[\s"'`:])text-slate-600(?![\w-])/g, message: "slate-600 text" },
];

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.(tsx?|jsx?|css)$/.test(entry.name)) yield full;
  }
}

function findViolations(source) {
  const found = [];
  source.split(/\r?\n/).forEach((line, index) => {
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) found.push({ line: index + 1, message: rule.message });
    }
  });
  return found;
}

async function main() {
  let failures = 0;
  for await (const file of walk(SRC)) {
    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    if (ALLOWLIST.has(rel)) continue;
    for (const v of findViolations(await readFile(file, "utf8"))) {
      console.error(`${rel}:${v.line}  ${v.message} (contrast floor)`);
      failures += 1;
    }
  }
  if (failures > 0) {
    console.error(`\n${failures} contrast-floor violation(s). Use text-[10px]+ and slate-400+ (or ink tokens).`);
    process.exitCode = 1;
  }
}

await main();
