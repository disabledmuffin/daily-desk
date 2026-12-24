// Full-page images of each screen (pinned bars placed at the bottom of the page).
// Usage: node scripts/mockups.mjs [outdir]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "/tmp/shots/mock";
mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL || "http://localhost:3000";
const CSS = ".sticky{position:static!important} nav.fixed{position:static!important} aside.sticky{height:auto!important;align-self:stretch}";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome" });

async function shoot(ctx, path, name, before) {
  const p = await ctx.newPage();
  await p.goto(base + path, { waitUntil: "networkidle" });
  if (before) await before(p);
  await p.addStyleTag({ content: CSS });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  await p.close();
}

for (const [dev, w, h, m] of [["desktop", 1440, 900, false], ["phone", 390, 844, true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: m ? 2 : 1.5, isMobile: m, hasTouch: m, timezoneId: "America/Denver" });
  await shoot(ctx, "/inbox", `inbox-${dev}`, (p) => p.getByRole("button", { name: /Add to calendar/ }).first().click());
  await shoot(ctx, "/todos", `todos-${dev}`, async (p) => {
    await p.getByLabel("Add a to-do in your own words").fill("call Grandpa Sunday");
    await p.getByRole("button", { name: "Add", exact: true }).click();
  });
  await shoot(ctx, "/calendar", `calendar-week-${dev}`);
  await shoot(ctx, "/calendar", `calendar-month-${dev}`, (p) => p.getByRole("radio", { name: "Month" }).click());
  await shoot(ctx, "/waiting", `waiting-${dev}`, (p) => p.getByRole("button", { name: /Check status/ }).nth(1).click());
  await shoot(ctx, "/settings", `settings-${dev}`);
  await shoot(ctx, "/history", `history-${dev}`);
  await shoot(ctx, "/", `today-${dev}`);
  await ctx.close();
}
await b.close();
