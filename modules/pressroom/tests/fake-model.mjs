// A stand-in for a model service (OpenAI-compatible), for walking through the screens without spending money.
// Keys: "zly…" is refused, "pusty…" has no funds, anything else works. Never used in production.
import { createHash } from "node:crypto";
import { createServer } from "node:http";

const MODELS = ["probny-maly", "probny-duzy", "probny-bez-ceny", "probne-wektory"];
// LiteLLM's second address: the price of a model of likeness, whose answers cost nothing.
export const info = { data: [] };
const hash = (text) => createHash("sha256").update(text).digest();
const send = (res, code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };

const headline = (user) => /Nagłówek: (.*)/.exec(user)?.[1]?.trim() ?? "Sprawa";

function answer(system, user) {
  if (/"ocena"/.test(system)) return { ocena: 35 + (hash(headline(user))[0] % 60), reklama: false };
  if (/"tytul"/.test(system)) return { tytul: `[próba] ${headline(user)}`.slice(0, 200), zdania: [/ZMYSLONA/.test(user) ? "Zatrudni 999 osób." : "To jest streszczenie próbne.", "Napisał je udawany model."], temat: "Inne" };
  if (/"zakres"/.test(system)) return { zakres: "single", fakt: { title: headline(user), subject: headline(user).split(" ")[0], action: "publikuje", object: headline(user).slice(0, 40), occurredAt: null }, podmioty: [] };
  if (/"zdania"/.test(system)) return { zdania: [{ tekst: "To jest próbne streszczenie okresu nieobecności.", nr: 1 }] };
  const ids = [...new Set(user.match(/\bC\d\b/g) ?? ["C1"])];
  // Two reports marked PARA are the same event; everything else is unrelated.
  const same = (user.match(/PARA/g)?.length ?? 0) > 1;
  return { decisions: ids.map((id) => ({ id, relation: same ? "SAME_OCCURRENCE" : "UNRELATED", confidence: 0.95 })) };
}

// The last request sent for each task, so a test can see what a setting changed in it.
export const seen = [];

export const server = createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => { raw += chunk; });
  req.on("end", () => {
    const key = (req.headers.authorization ?? "").replace("Bearer ", "");
    if (key.startsWith("zly")) return send(res, 401, { error: "bad key" });
    if (key.startsWith("pusty")) return send(res, 402, { error: "insufficient funds" });
    if (req.url === "/v1/models") {
      return send(res, 200, { data: MODELS.map((id) => (id === "probny-bez-ceny" || id === "probne-wektory" ? { id } : { id, pricing: { prompt: "0.0000001", completion: "0.0000004" } })) });
    }
    if (req.url === "/v1/model/info") return send(res, 200, info);
    const body = raw ? JSON.parse(raw) : {};
    if (req.url === "/v1/chat/completions") seen.push(body);
    if (req.url === "/v1/embeddings") {
      const input = [body.input].flat();
      const vector = (text) => {
        const v = new Array(64).fill(0);
        for (const word of String(text).toLowerCase().match(/\p{L}{4,}/gu) ?? []) v[hash(word)[0] % 64] += 1;
        return v;
      };
      return send(res, 200, { data: input.map((text, index) => ({ index, embedding: vector(text) })), usage: { prompt_tokens: 20, total_tokens: 20 } });
    }
    if (req.url === "/v1/chat/completions") {
      const text = (role) => body.messages.filter((m) => m.role === role).map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content))).join("\n");
      const content = JSON.stringify(answer(text("system"), text("user")));
      return send(res, 200, { choices: [{ message: { content }, finish_reason: "stop" }], usage: { prompt_tokens: Math.ceil(raw.length / 4), completion_tokens: Math.ceil(content.length / 4) } });
    }
    send(res, 404, { error: "not found" });
  });
});
if (import.meta.main) server.listen(Number(process.env.PORT ?? 8080));
