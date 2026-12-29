// Clicks "Wczytaj listę startową" on a phone and waits until every source had its trial fetch.
import { chromium } from "/app/node_modules/playwright-core/index.mjs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE } });
await page.goto("http://pressroom-api-1:3000/zrodla", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Wczytaj listę startową" }).first().click();
await page.getByText("Sprawdzam listę startową").waitFor({ timeout: 30000 });
await page.screenshot({ path: "/out/zrzuty/lista-w-trakcie.png" });
await page.getByText("Sprawdzam listę startową").waitFor({ state: "hidden", timeout: 1500000 });
console.log(await page.getByText(/^Działa \d+ z \d+/).innerText());
await page.screenshot({ path: "/out/zrzuty/lista-wczytana.png" });
await browser.close();
