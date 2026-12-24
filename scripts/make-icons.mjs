// Renders the PNG app icons from public/icons/icon.svg with headless Chrome.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const svg = readFileSync("public/icons/icon.svg", "utf8");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome" });
const page = await browser.newPage();
for (const [name, size, pad] of [["icon-192", 192, 0], ["icon-512", 512, 0], ["apple-touch-icon", 180, 0.0001], ["icon-maskable-512", 512, 0.1]]) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  const body = pad
    ? `<div style="width:${size}px;height:${size}px;background:#3E6A4B;display:grid;place-items:center">${svg.replace("<svg ", `<svg width="${inner}" height="${inner}" `)}</div>`
    : svg.replace("<svg ", `<svg width="${size}" height="${size}" `);
  await page.setContent(`<html><body style="margin:0">${body}</body></html>`);
  await page.screenshot({ path: `public/icons/${name}.png`, omitBackground: !pad });
}
await browser.close();
