// N1–N3, N5, W10, W11 through the screen on the private copy. argv[2]: "telefon" or "komputer".
import { chromium } from "/app/node_modules/playwright-core/index.mjs";
const base = process.env.BASE;
const who = process.argv[2] ?? "telefon";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: who === "telefon" ? { width: 390, height: 844 } : { width: 1280, height: 900 }, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE } });
page.on("pageerror", (e) => console.log("page error:", e.message));
const shot = (name, full = false) => page.screenshot({ path: `/out/proba/${who}-${name}.png`, fullPage: full });
const note = (text) => console.log("-", text.replace(/\s+/g, " "));
const open = async (path) => { await page.goto(base + path, { waitUntil: "networkidle" }); await page.waitForTimeout(500); };
const title = () => page.getByRole("heading", { level: 1 }).innerText();
const cards = () => page.locator("[data-sprawa]");
const step = async (name, run) => { try { await run(); } catch (e) { console.log("NIE PRZESZŁO", name, e.message.split("\n")[0]); await shot(`blad-${name}`); } };

await step("lista", async () => {
  const start = Date.now();
  await open("/");
  await cards().first().waitFor();
  note(`nagłówek: ${await title()}; na liście ${await cards().count()}; wczytane w ${Date.now() - start} ms`);
  await shot("n1-lista");
});
await step("dlaczego", async () => {
  const card = cards().first();
  await card.getByRole("button", { name: "Dlaczego tu?" }).click();
  note(`dlaczego tu: ${await card.innerText()}`);
  await card.getByRole("button", { name: "Śledź" }).click();
  await card.getByRole("button", { name: "Nie śledź" }).waitFor();
  await cards().nth(1).getByRole("button", { name: "Zapisz" }).click();
  await cards().nth(1).getByRole("button", { name: "Usuń z zapisanych" }).waitFor();
  await shot("n3-sledz-dlaczego");
  const third = cards().nth(2);
  await third.getByRole("button", { name: "Mniej takich" }).click();
  await third.getByRole("button", { name: /^Mniej z: / }).click();
  await page.waitForTimeout(800);
  note("śledź, zapisz i mniej takich kliknięte");
});
await step("pozostale", async () => {
  await open("/");
  const more = page.getByRole("button", { name: /Pokaż pozostałe/ });
  const label = await more.innerText();
  await more.click();
  await page.getByRole("heading", { level: 2 }).first().waitFor();
  note(`${label}; po rozwinięciu kart ${await cards().count()}, nagłówek ${await title()}`);
  await shot("n2-pozostale", true);
});
await step("sprawa", async () => {
  await open("/");
  await cards().first().getByRole("heading").getByRole("link").click();
  await page.getByRole("heading", { name: "Kto o tym pisze" }).waitFor();
  await shot("sprawa", true);
  note("widok sprawy otwarty");
});
await step("zakladki", async () => {
  for (const [path, name] of [["/sledzone", "n3-sledzone"], ["/zapisane", "n3-zapisane"], ["/ustawienia/mniej", "n3-mniej"]]) {
    await open(path);
    await shot(name);
  }
  note(`mniej takich: ${await page.locator("ul").last().innerText()}`);
  await open("/archiwum");
  await page.getByLabel("Słowo").fill("model");
  await page.getByRole("button", { name: "Szukaj" }).click();
  await page.waitForTimeout(1200);
  note(`archiwum, słowo „model”: ${await cards().count()} spraw`);
  await shot("archiwum");
});
await step("przejrzane", async () => {
  await open("/");
  const before = await title();
  await page.getByRole("button", { name: "Przejrzane" }).click();
  await page.getByRole("heading", { name: /Nic nowego/ }).waitFor();
  note(`przed: ${before}; po „Przejrzane”: ${await title()}`);
  await shot("n1-przejrzane");
  await page.reload({ waitUntil: "networkidle" });
  note(`po odświeżeniu: ${await title()}`);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await cards().first().waitFor();
  note(`po „Cofnij”: ${await title()}`);
});
await step("koszty", async () => {
  await open("/ustawienia/koszty");
  note((await page.getByText(/^Dziś .* z /).innerText()));
  await shot("w11-koszty", true);
});
await step("limit", async () => {
  await open("/ustawienia");
  const form = page.getByRole("form", { name: "Limit dzienny" });
  await form.getByLabel(/Limit dzienny/).fill("0");
  await form.getByRole("button", { name: "Zapisz" }).click();
  await page.waitForTimeout(1000);
  await open("/");
  note(`limit 0 zł: ${await page.getByRole("alert").first().innerText()}`);
  await shot("w10-limit");
  await page.getByRole("button", { name: "Zwiększ limit na dziś" }).click();
  await page.getByLabel("Nowy limit na dziś (zł)").fill("10");
  await page.getByRole("button", { name: "Ustaw na dziś" }).click();
  await page.getByRole("alert").first().waitFor({ state: "hidden", timeout: 10000 });
  note("po zwiększeniu limitu pasek zniknął");
  await open("/ustawienia");
  await page.getByRole("form", { name: "Limit dzienny" }).getByRole("button", { name: "Przywróć domyślną" }).click();
  await page.waitForTimeout(1000);
});
await browser.close();
