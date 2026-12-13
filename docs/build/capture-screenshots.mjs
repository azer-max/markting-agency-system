/**
 * Captures annotated screenshots for the documentation.
 *
 * Starts a temporary Vite dev server, signs in through the login screen as each screen's user
 * (one isolated browser context per screen, so every capture starts from fresh seed data),
 * draws numbered callouts on the requested elements and saves PNGs to docs/screenshots/.
 *
 *   node capture-screenshots.mjs            # all screens
 *   node capture-screenshots.mjs SCR-05     # only matching ids
 */
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createServer } from "vite";
import { BRAND } from "../../src/config/brand.js";
import { SCREENS } from "./screens.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "../..");
const outDir = path.resolve(here, "../screenshots");
const manifestPath = path.join(outDir, "manifest.json");
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 5199;
const BASE = `http://localhost:${PORT}`;
const DESKTOP = { width: 1440, height: 900 };

const only = process.argv.slice(2);
const screens = only.length ? SCREENS.filter((s) => only.includes(s.id)) : SCREENS;
const settle = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickTarget(page, target) {
  const ok = await page.evaluate(({ sel, text, within }) => {
    const scope = within ? document.querySelector(within) : document;
    if (!scope) return false;
    const el = sel
      ? scope.querySelector(sel)
      : [...scope.querySelectorAll("button, a, [role=tab], [role=menuitem]")].find((e) => e.textContent.trim().replace(/\s+/g, " ").startsWith(text));
    el?.click();
    return Boolean(el);
  }, target);
  if (!ok) throw new Error(`Action target not found: ${JSON.stringify(target)}`);
}

async function signIn(page, name) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.waitForSelector(".login__person");
  const ok = await page.evaluate((n) => {
    const card = [...document.querySelectorAll(".login__person")].find((b) => b.textContent.includes(n));
    card?.click();
    return Boolean(card);
  }, name);
  if (!ok) throw new Error(`Login card not found for ${name}`);
  await page.waitForFunction(() => location.pathname !== "/login", { timeout: 15000 });
}

/** Draws numbered callouts in a fixed overlay; returns which markers were placed and their numbers. */
function annotate(markers, color) {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const shownHeight = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    return r.width > 4 && r.height > 4 && shownHeight >= Math.min(24, r.height) && r.right > 0 && r.left < innerWidth;
  };
  const find = (m) => {
    const scope = m.within ? document.querySelector(m.within) : document;
    if (!scope) return null;
    if (m.sel) return [...scope.querySelectorAll(m.sel)].find(visible) ?? null;
    const candidates = [...scope.querySelectorAll("button, a, [role=tab], h1, h2, h3, label, th")].filter(visible);
    const norm = (e) => e.textContent.trim().replace(/\s+/g, " ");
    return candidates.find((e) => norm(e) === m.text) ?? candidates.find((e) => norm(e).startsWith(m.text)) ?? null;
  };

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "2147483647" });
  document.body.appendChild(layer);

  const badges = [];
  const badgeSpot = (x, y) => {
    let spot = { x: Math.max(x, 4), y: Math.max(y, 4) };
    while (badges.some((b) => Math.abs(b.x - spot.x) < 30 && Math.abs(b.y - spot.y) < 30)) spot = { x: spot.x + 32, y: spot.y };
    badges.push(spot);
    return spot;
  };

  let n = 0;
  return markers.map((m, index) => {
    const el = find(m);
    if (!el) return { index, found: false };
    n += 1;
    const r = el.getBoundingClientRect();
    const left = Math.max(r.left - 3, 2);
    const top = Math.max(r.top - 3, 2);
    const width = Math.min(r.right + 3, innerWidth - 2) - left;
    const height = Math.min(r.bottom + 3, innerHeight - 2) - top;

    const box = document.createElement("div");
    Object.assign(box.style, {
      position: "absolute",
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
      border: `2px solid ${color}`,
      borderRadius: "8px",
      boxShadow: `0 0 0 3px ${color}40`,
    });
    const spot = badgeSpot(left - 12, top - 12);
    const badge = document.createElement("div");
    badge.textContent = String(n);
    Object.assign(badge.style, {
      position: "absolute",
      left: `${spot.x}px`,
      top: `${spot.y}px`,
      width: "26px",
      height: "26px",
      borderRadius: "50%",
      background: color,
      color: "#fff",
      font: "700 14px/26px Inter, system-ui, sans-serif",
      textAlign: "center",
      boxShadow: "0 2px 6px rgba(0,0,0,.45), 0 0 0 2px #fff",
    });
    layer.append(box, badge);
    return { index, found: true, number: n };
  });
}

async function captureScreen(browser, screen) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  try {
    await page.setViewport({ ...(screen.viewport ?? DESKTOP), deviceScaleFactor: 2 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    if (screen.user) await signIn(page, screen.user);
    await page.goto(`${BASE}${screen.route}`, { waitUntil: "networkidle0" });
    await page.waitForSelector(screen.user ? "main" : "body");
    await settle(700);

    for (const action of screen.actions ?? []) {
      if (action.click) await clickTarget(page, { sel: null, text: null, within: null, ...action.click });
      if (action.type) await page.keyboard.type(action.type, { delay: 40 });
      await settle(600);
    }

    await page.addStyleTag({ content: ".toaster { display: none !important; }" });
    if (screen.fullPage) {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewport({ ...(screen.viewport ?? DESKTOP), height: Math.min(height, 2400), deviceScaleFactor: 2 });
      await settle(400);
    }
    const placed = await page.evaluate(annotate, screen.markers, BRAND.colors.primary);
    await page.screenshot({ path: path.join(outDir, screen.file) });
    const missing = placed.filter((p) => !p.found).map((p) => screen.markers[p.index].label);
    console.log(`${screen.id} ✓ ${screen.file}${missing.length ? `  (markers not found: ${missing.join(", ")})` : ""}`);
    return { id: screen.id, file: screen.file, placed };
  } finally {
    await context.close();
  }
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const previous = await readFile(manifestPath, "utf8")
    .then(JSON.parse)
    .catch(() => ({ screens: [] }));

  const server = await createServer({
    root: projectRoot,
    configFile: path.join(projectRoot, "vite.config.js"),
    logLevel: "error",
    server: { port: PORT, strictPort: true },
  });
  await server.listen();
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--hide-scrollbars", "--font-render-hinting=none"] });

  const results = [];
  try {
    for (const screen of screens) results.push(await captureScreen(browser, screen));
  } finally {
    await browser.close();
    await server.close();
  }

  const merged = new Map(previous.screens.map((s) => [s.id, s]));
  results.forEach((r) => merged.set(r.id, r));
  const ordered = SCREENS.map((s) => merged.get(s.id)).filter(Boolean);
  await writeFile(manifestPath, JSON.stringify({ capturedAt: new Date().toISOString(), screens: ordered }, null, 2));
  console.log(`\n${results.length} screenshot(s) written to ${path.relative(projectRoot, outDir)}/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
