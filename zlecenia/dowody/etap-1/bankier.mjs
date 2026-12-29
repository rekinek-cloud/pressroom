// B8: a new Bankier.pl entry is visible in Newsy. Read only. argv[2]: a fragment of its title.
import { chromium } from "/app/node_modules/playwright-core/index.mjs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE } });
await page.goto(process.env.BASE ?? "http://pressroom-api-1:3000", { waitUntil: "networkidle" });
const more = page.getByRole("button", { name: /Pokaż pozostałe/ });
if (await more.count()) { await more.click(); await page.waitForTimeout(3000); }
const card = page.locator("[data-sprawa]", { hasText: process.argv[2] }).first();
await card.waitFor({ timeout: 20000 });
await card.scrollIntoViewIfNeeded();
await card.screenshot({ path: "/out/zrzuty/bankier-w-newsach.png" });
console.log((await card.innerText()).replace(/\s+/g, " "));
await browser.close();
