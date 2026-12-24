// Builds dist-preview/index.html: one self-contained page (JS + CSS inlined).
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "dist-preview");
mkdirSync(out, { recursive: true });

const js = await build({
  entryPoints: [path.join(root, "preview/main.tsx")],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  target: "es2020",
  define: { "process.env.NODE_ENV": '"production"' },
  alias: {
    "next/link": path.join(root, "preview/shims/link.tsx"),
    "next/navigation": path.join(root, "preview/shims/navigation.ts"),
    "@": path.join(root, "src"),
  },
});

execFileSync("npx", ["@tailwindcss/cli", "-i", "src/app/globals.css", "-o", "dist-preview/app.css", "--minify"], { cwd: root, stdio: "inherit" });
const css = readFileSync(path.join(out, "app.css"), "utf8");
const icon = readFileSync(path.join(root, "public/icons/icon.svg"), "utf8");

const html = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Daily Desk preview</title>
<meta name="claude:search" content="A clickable preview of Daily Desk, a calm personal assistant app for email, tasks and calendar. It shows a Today screen with a greeting, a day timeline of events drawn as soft green hills, a task checklist, the coming week and a review summary, on warm cream paper colours. Runs on illustrative demo data, like a personal dashboard or planner.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Inter:wght@400..700&display=swap">
<style>:root{--font-inter:"Inter";--font-fraunces:"Fraunces"}${css.replace(/<\/style/gi, "<\\/style")}</style>
</head>
<body>
<div id="root"></div>
<script>${js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
writeFileSync(path.join(out, "index.html"), html);
console.log("wrote", path.join(out, "index.html"), (html.length / 1024).toFixed(0) + " KB");
