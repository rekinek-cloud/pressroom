// How long the News screen takes with 10 000 new stories (worst case) on the private copy.
import { chromium } from "/app/node_modules/playwright-core/index.mjs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE } });
for (let i = 1; i <= 10; i++) {
  const start = Date.now();
  await page.goto(`${process.env.BASE}/`, { waitUntil: "commit" });
  await page.locator("[data-sprawa]").first().waitFor({ timeout: 60000 });
  console.log(`próba ${i}: ${Date.now() - start} ms, ${await page.getByRole("heading", { level: 1 }).innerText()}`);
}
await browser.close();
