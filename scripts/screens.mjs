// Takes desktop, tablet and phone screenshots of a page. Usage: node scripts/screens.mjs [path] [outdir]
import { chromium } from "@playwright/test";
const path = process.argv[2] || "/";
const out = process.argv[3] || "/tmp/shots";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome" });
for (const [name, w, h, mobile] of [["desktop", 1600, 1000, false], ["tablet", 900, 1100, false], ["phone", 390, 844, true]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, timezoneId: process.env.TZ_ID || undefined });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`http://localhost:3000${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const slug = path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "today";
  await page.screenshot({ path: `${out}/${slug}-${name}.png`, fullPage: process.env.FULL === "1" && name !== "desktop" });
  if (errors.length) console.log(name, "errors:", errors);
  await ctx.close();
}
await browser.close();
