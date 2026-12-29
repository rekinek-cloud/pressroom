// Screenshots of every screen on a phone and a computer, with anything the browser complains about.
// Run: docker run --rm --network proxy-network --user 0 -e GATE -e BASE -e OUT -v <this folder>:/out pilot-app-mcp:latest node /out/ekrany.mjs [paths...]
import { chromium, devices } from "/app/node_modules/playwright-core/index.mjs";

const base = process.env.BASE ?? "http://pressroom-api-1:3000";
const out = `/out/${process.env.OUT ?? "zrzuty"}`;
const paths = process.argv.length > 2 ? process.argv.slice(2) : ["/", "/sledzone", "/zapisane", "/archiwum", "/zrodla", "/zrodla/dodaj", "/stan", "/ustawienia", "/ustawienia/modele", "/ustawienia/koszty", "/ustawienia/polecenia", "/ustawienia/mniej"];
const browser = await chromium.launch();
for (const [name, options] of [["telefon", { ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }], ["ipad", { viewport: { width: 820, height: 1180 } }], ["komputer", { viewport: { width: 1280, height: 900 } }]]) {
  const context = await browser.newContext({ ...options, locale: "pl-PL", extraHTTPHeaders: { "X-Pressroom-Gate": process.env.GATE ?? "" } });
  const page = await context.newPage();
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(name, "console:", m.text().slice(0, 200)); });
  page.on("pageerror", (e) => console.log(name, "page error:", e.message.slice(0, 200)));
  for (const path of paths) {
    await page.goto(base + path, { waitUntil: "networkidle", timeout: 30000 }).catch((e) => console.log(path, e.message.slice(0, 100)));
    await page.waitForTimeout(700);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 1) console.log(name, path, "wystaje w bok o", wide, "px");
    await page.screenshot({ path: `${out}/${name}${path.replaceAll("/", "-") || "-"}.png`, fullPage: false });
  }
  await context.close();
}
await browser.close();
console.log("gotowe");
