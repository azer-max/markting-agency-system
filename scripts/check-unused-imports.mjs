#!/usr/bin/env node
/** Lists named imports that are never referenced in the importing file. Usage: node scripts/check-unused-imports.mjs [dir] */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "src");
const files = [];
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(jsx?|mjs)$/.test(e.name)) files.push(full);
  });
walk(root);

let problems = 0;
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const importRe = /^import\s+([^'"]+?)\s+from\s+["'][^"']+["'];?/gm;
  const body = src.replace(importRe, "");
  const unused = [];
  for (const [, clause] of src.matchAll(importRe)) {
    const names = [];
    const named = clause.match(/\{([^}]*)\}/);
    if (named) named[1].split(",").forEach((n) => n.trim() && names.push(n.trim().split(/\s+as\s+/).pop()));
    const def = clause.replace(/\{[^}]*\}/, "").replace(/\*\s+as\s+(\w+)/, "$1").split(",").map((s) => s.trim()).filter(Boolean);
    names.push(...def);
    names.forEach((n) => !new RegExp(`\\b${n}\\b`).test(body) && unused.push(n));
  }
  if (unused.length) {
    problems++;
    console.log(`${path.relative(process.cwd(), file)}: ${unused.join(", ")}`);
  }
}
process.exit(problems ? 1 : 0);
