// N5: the first visit after several days.
import { chromium } from "/app/node_modules/playwright-core/index.mjs";
const browser = await chromium.launch();
for (const [who, viewport] of [["telefon", { width: 390, height: 844 }], ["komputer", { width: 1280, height: 900 }]]) {
  const page = await browser.newPage({ viewport, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE } });
  await page.goto(`${process.env.BASE}/`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Pod Twoją nieobecność" }).waitFor({ timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.reload({ waitUntil: "networkidle" });
  console.log(who, (await page.getByRole("heading", { level: 1 }).innerText()), "|", (await page.locator('[data-slot="card"]').first().innerText()).replace(/\s+/g, " ").slice(0, 200));
  await page.screenshot({ path: `/out/proba/${who}-n5-nieobecnosc.png` });
  await page.close();
}
await browser.close();
