// W3–W7 through the screen on the private copy.
import { chromium } from "/app/node_modules/playwright-core/index.mjs";
const base = process.env.BASE;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE } });
page.on("pageerror", (e) => console.log("page error:", e.message));
const note = (t) => console.log("-", t.replace(/\s+/g, " "));
const shot = (n) => page.screenshot({ path: `/out/proba/w-${n}.png`, fullPage: true });

async function check(address, file) {
  await page.goto(`${base}/zrodla/dodaj`, { waitUntil: "networkidle" });
  await page.getByLabel("Adres strony").fill(address);
  await page.getByRole("button", { name: "Sprawdź adres" }).click();
  await page.getByRole("button", { name: "Sprawdź adres" }).waitFor({ timeout: 120000 });
  await page.waitForTimeout(500);
  const messages = await page.locator('[data-slot="alert"]').allInnerTexts();
  const found = await page.getByRole("heading", { name: "Ostatnie wpisy" }).count();
  note(`${address}: ${found ? `podgląd wpisów (${await page.locator('[data-slot="card"] li').count()})` : "bez podglądu"}; ${messages.filter((m) => !m.startsWith("Brak klucza")).join(" | ")}`);
  if (file) await shot(file);
  return found;
}

if (await check("https://xkcd.com", "w3-podglad")) {
  await page.getByLabel("Nazwa").fill("xkcd (próba)");
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await page.getByText("Dodane:").waitFor();
  note("źródło dodane");
}
await check("https://xkcd.com", "w3-duplikat");
await check("http://10.0.0.1/feed", "w3-adres-wewnetrzny");
await check("http://db:5432", "w3-adres-wewnetrzny-2");
await check("https://github.com/nodejs/node/releases", "w4-github");
await check("https://t.me/s/durov", "w4-telegram");
await check("https://example.com", "w4-nic");
await check("https://nie-ma-takiej-strony-pressroom.pl", "w4-brak-adresu");

await page.goto(`${base}/zrodla`, { waitUntil: "networkidle" });
await page.getByLabel("Szukaj").fill("xkcd");
const row = page.locator('[data-slot="card"]').filter({ hasText: "xkcd" }).first();
await row.getByRole("button", { name: "Wstrzymaj" }).click();
await row.getByRole("button", { name: "Wznów" }).waitFor();
note(`po wstrzymaniu: ${await row.getByText("Wstrzymane", { exact: true }).count() ? "Wstrzymane" : "?"}`);
await row.getByRole("button", { name: "Wznów" }).click();
await row.getByRole("button", { name: "Wstrzymaj" }).waitFor();
await row.getByRole("button", { name: "Zmień" }).click();
await page.getByLabel("Waga").selectOption("pierwotne");
await page.getByLabel("Warunki korzystania").fill("Tylko tytuł i odnośnik.");
await page.getByRole("button", { name: "Zapisz" }).click();
await page.getByText("Warunki: Tylko tytuł i odnośnik.").waitFor();
note("waga i warunki zapisane");
await shot("w5-w6-zrodlo");
await page.getByLabel("Szukaj").fill("");
await page.getByLabel("Stan").selectOption("wstrzymane");
note(`wstrzymane na liście: ${await page.locator('[data-slot="card"]').count()}; pierwsze: ${(await page.locator('[data-slot="card"]').first().innerText()).slice(0, 160)}`);
await page.locator('[data-slot="card"]').first().getByRole("button", { name: "Spróbuj teraz" }).click();
await page.getByRole("status").filter({ hasText: /./ }).last().waitFor({ timeout: 60000 });
await page.waitForTimeout(8000);
note(`Spróbuj teraz: ${(await page.getByRole("status").allInnerTexts()).filter(Boolean).join(" | ")}`);
await shot("w7-wstrzymane");
await browser.close();
