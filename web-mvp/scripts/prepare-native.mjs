#!/usr/bin/env node
/**
 * Collect the static SPA used by the Capacitor iOS/Android shells.
 * Same client output as GitHub Pages, but with base `/` so the WebView
 * can load hashed assets from the app origin.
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
const candidates = [join(root, "dist/client"), join(root, "dist"), join(root, ".output/public")];
const source = candidates.find((dir) => existsSync(dir) && existsSync(join(dir, "assets")));
if (!source) {
  console.error("[native] no client assets found. Looked in:", candidates.join(", "));
  process.exit(1);
}

const out = join(root, "native-dist");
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
    console.error("[native] no JS entry in", join(out, "assets"));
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
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/icons/icon-180.png" />
    <link rel="icon" href="/favicon.svg" />
    ${css ? `<link rel="stylesheet" href="/assets/${css}" />` : ""}
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/${entry}"></script>
  </body>
</html>
`;
  writeFileSync(join(out, "index.html"), html);
  indexPath = join(out, "index.html");
  console.log("[native] wrote fallback SPA shell using", entry);
}

copyFileSync(indexPath, join(out, "index.html"));
console.log("[native] wrote", out, "from", source);
