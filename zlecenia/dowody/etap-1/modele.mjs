// W9 and W10 through the screen, on the private copy with the stand-in model service: keys, models, prices.
import { chromium } from "/app/node_modules/playwright-core/index.mjs";
const base = process.env.BASE;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE } });
page.on("pageerror", (e) => console.log("page error:", e.message));
const shot = async (name, locator) => (locator ?? page).screenshot({ path: `/out/proba/w9-${name}.png` });
const note = (text) => console.log("-", text);

async function add(name, address, key) {
  const form = page.getByRole("form", { name: "Nowy dostawca" });
  await form.getByLabel("Nazwa").fill(name);
  await form.getByLabel("Adres").fill(address);
  await form.getByLabel("Klucz").fill(key);
  await form.getByRole("button", { name: "Dodaj i sprawdź" }).click();
  const card = page.locator('[data-slot="card"]').filter({ has: page.getByRole("heading", { name, exact: true }) });
  await card.getByRole("status").or(card.getByRole("alert")).first().waitFor({ timeout: 30000 });
  note(`${name}: ${(await card.getByRole("status").or(card.getByRole("alert")).first().innerText()).replace(/\s+/g, " ")}`);
  return card;
}

await page.goto(`${base}/ustawienia/modele`, { waitUntil: "networkidle" });
for (const [name, address, key, file] of [
  ["Zły", "http://atrapa:8080/v1", "zly-klucz-1234", "zly-klucz"],
  ["Pusty", "http://atrapa:8080/v1", "pusty-klucz-1234", "brak-srodkow"],
  ["Zgubiony", "http://nie-ma-takiego.invalid/v1", "klucz-1234", "nie-odpowiada"],
]) {
  const card = await add(name, address, key);
  await shot(file, card);
  await card.getByRole("button", { name: "Usuń" }).click();
  await card.getByRole("button", { name: "Tak, usuń" }).click();
  await card.waitFor({ state: "hidden" });
}
const good = await add("Próbny", "http://atrapa:8080/v1", "dobry-klucz-ABCD");
await shot("dziala", good);
note(`klucz na ekranie: ${/klucz kończy się na \S+/.exec(await good.innerText())?.[0]}; całego klucza w treści strony: ${(await page.content()).includes("dobry-klucz-ABCD") ? "JEST" : "nie ma"}`);

async function choose(activity, model, price) {
  const form = page.getByRole("form", { name: activity });
  await form.getByLabel("Dostawca").selectOption({ label: "Próbny" });
  await form.getByLabel("Model").selectOption(model);
  if (price) {
    await form.getByLabel(/Cena wejścia/).fill(price[0]);
    await form.getByLabel(/Cena wyjścia/).fill(price[1]);
  }
  await form.getByRole("button", { name: "Zapisz" }).click();
  await page.getByRole("form", { name: activity }).locator("xpath=..").getByText("Zapisane.").waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(600);
  note(`${activity}: ${model}`);
}

await choose("Ocena ważności", "probny-bez-ceny");
await page.reload({ waitUntil: "networkidle" });
note(`model bez ceny: ${await page.getByText("Podaj cenę tego modelu").first().innerText()}`);
await shot("bez-ceny");
await choose("Ocena ważności", "probny-bez-ceny", ["0,2", "0,8"]);
await choose("Pisanie po polsku", "probny-duzy");
await choose("Porządkowanie faktów", "probny-maly");
await choose("Łączenie w sprawy", "probny-maly");
await choose("Podobieństwo treści", "probne-wektory", ["0,02", "0"]);
await page.reload({ waitUntil: "networkidle" });
await page.screenshot({ path: "/out/proba/w9-modele-wybrane.png", fullPage: true });
await browser.close();
