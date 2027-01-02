#!/usr/bin/env node
/**
 * Collect the static GitHub Pages artifact.
 * Looks for a prerendered index.html; if the Start SPA build only emitted
 * hashed assets, write a small shell that boots the client bundle.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const base = process.env.PAGES_BASE || "/Khon-Kaen-Night/";
const candidates = [join(root, "dist/client"), join(root, "dist"), join(root, ".output/public")];
const source = candidates.find((dir) => existsSync(dir) && existsSync(join(dir, "assets")));
if (!source) {
  console.error("[pages] no client assets found. Looked in:", candidates.join(", "));
  process.exit(1);
}

const out = join(root, "pages-dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(source, out, { recursive: true });

function findHtml(dir) {
  for (const name of ["index.html", "_shell.html"]) {
    const path = join(dir, name);
    if (existsSync(path) && readFileSync(path, "utf8").includes("<script")) return path;
  }
  return null;
}

let indexPath = findHtml(out);
if (!indexPath) {
  const assets = readdirSync(join(out, "assets"));
  const css = assets.find((f) => f.endsWith(".css"));
  const entry =
    assets.find((f) => f.startsWith("index-") && f.endsWith(".js")) ||
    assets.find((f) => f.endsWith(".js"));
  if (!entry) {
    console.error("[pages] no JS entry in", join(out, "assets"));
    process.exit(1);
  }
  const html = `<!doctype html>
<html lang="th">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#07060d" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Khon Kaen Night" />
    <title>Khon Kaen Night</title>
    <link rel="manifest" href="${base}manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}icons/icon-180.png" />
    <link rel="icon" href="${base}favicon.svg" />
    ${css ? `<link rel="stylesheet" href="${base}assets/${css}" />` : ""}
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="${base}assets/${entry}"></script>
  </body>
</html>
`;
  writeFileSync(join(out, "index.html"), html);
  indexPath = join(out, "index.html");
  console.log("[pages] wrote fallback SPA shell using", entry);
}

copyFileSync(indexPath, join(out, "index.html"));
copyFileSync(join(out, "index.html"), join(out, "404.html"));
writeFileSync(join(out, ".nojekyll"), "");

const STATIC_ROUTES = ["login", "bookings", "alerts", "profile", "chat", "admin", "venue", "venue/login", "venue/onboard"];
const CATALOG_SLUGS = [
  "baan-lao",
  "bueng-roof",
  "solo-room",
  "stage-khon",
  "lang-maan",
  "casa-notte",
  "rabiang-mai",
  "hong-muet",
  "u-bar-campus",
];

function writeRouteShell(route) {
  const dir = join(out, route);
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(out, "index.html"), join(dir, "index.html"));
}

async function approvedSlugs() {
  const url = "https://xhmlirjwkndvtvjgkwbe.supabase.co";
  const key = "sb_publishable_kxYweoPIdapnPFs4z3sTog_KB-k5ZeG";
  try {
    const res = await fetch(`${url}/rest/v1/venues?select=slug&status=eq.approved`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows.map((row) => row.slug).filter((slug) => typeof slug === "string" && slug) : [];
  } catch {
    return [];
  }
}

for (const route of STATIC_ROUTES) writeRouteShell(route);
const slugs = [...new Set([...CATALOG_SLUGS, ...(await approvedSlugs())])];
for (const slug of slugs) writeRouteShell(`v/${slug}`);
console.log("[pages] wrote", out, "from", source, "routes", STATIC_ROUTES.length, "venues", slugs.length);
