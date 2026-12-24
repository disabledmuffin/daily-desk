// Interaction check across screens. Exits non-zero on page errors.
import { chromium } from "@playwright/test";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const base = process.env.BASE_URL || "http://localhost:3000";
await p.goto(base + "/");
await p.getByText("Review project proposal").click();
await p.getByRole("tab", { name: "Next 30 days" }).click();

await p.goto(base + "/inbox");
await p.getByRole("button", { name: /Add to calendar/ }).first().click();
await p.getByRole("button", { name: "Add event" }).click();
await p.getByRole("button", { name: /Draft reply/ }).first().click();
await p.getByRole("button", { name: "Save to Gmail drafts" }).click();
await p.getByRole("button", { name: /Make to-do/ }).first().click();

await p.goto(base + "/todos");
await p.getByLabel("Add a to-do in your own words").fill("call Grandpa Sunday");
await p.getByRole("button", { name: "Add", exact: true }).click();
await p.getByRole("button", { name: "Save to-do" }).click();

await p.goto(base + "/waiting");
await p.getByRole("button", { name: /Check status/ }).first().click();
await p.getByRole("button", { name: /Draft a nudge/ }).first().click();

await p.goto(base + "/calendar");
const conflicts = await p.getByText(/things? to look at/).innerText();
await p.getByRole("radio", { name: "Month" }).click();

await p.goto(base + "/settings");
await p.getByRole("radio", { name: "Dark" }).click();
const theme = await p.evaluate(() => document.documentElement.dataset.theme);
await p.getByRole("radio", { name: "Light" }).click();

await p.goto(base + "/history");
const hist = (await p.locator("main ol").allInnerTexts()).join(" | ").replace(/\n/g, " ");
console.log("conflicts:", conflicts, "| theme after Dark:", theme);
console.log("history:", hist.slice(0, 900));
console.log("errors:", errs);
await b.close();
if (errs.length) process.exit(1);
