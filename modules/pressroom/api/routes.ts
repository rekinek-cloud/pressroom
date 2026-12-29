// The only addresses that answer: the login, our screens and their data. Everything else is closed.
import { timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { config } from "@aihot/backend/config";
import { sql } from "@aihot/backend/db";
import { ACTIVITIES, SECTIONS, SETTINGS } from "../shared/settings.ts";
import * as auth from "../backend/auth.ts";
import { catchupFor, writeCatchup } from "../backend/catchup.ts";
import * as models from "../backend/models.ts";
import * as news from "../backend/news.ts";
import { allowBacklog, event, status } from "../backend/ops.ts";
import { isPromptName, prompt, promptHistory, PROMPTS, revertPrompt, savePrompt } from "../backend/prompts.ts";
import { resetSetting, saveSetting, settings, UserError } from "../backend/settings.ts";
import * as sources from "../backend/sources.ts";
import { costReport, dailyLimit, raiseToday, totals } from "../backend/spend.ts";

const WEB = path.join(import.meta.dirname, "../panel/dist");
const COOKIE = "pr_session";
const OPEN_API = new Set(["/api/pressroom/session", "/api/pressroom/setup", "/api/pressroom/login"]);
/** Addresses of the screens; each gets the same empty page, which asks for the data after login. */
const SCREENS = /^\/(?:|logowanie|sledzone|zapisane|archiwum|zrodla|zrodla\/dodaj|stan|ustawienia(?:\/[a-z-]+)?|sprawa\/[\w-]+)$/;
const ASSET = /^\/(?:assets\/[\w.-]+|ikona\.svg)$/;

/**
 * The owner's login on a server with a login of its own in front (on dev: the same one every panel uses): the proxy
 * adds a secret header to requests it let through, and overwrites one a browser sends. Without the secret the panel's
 * own password is the login.
 */
const gateSecret = () => process.env.PRESSROOM_GATE_SECRET ?? "";
export function throughProxy(req: FastifyRequest): boolean {
  const want = Buffer.from(gateSecret());
  const got = Buffer.from(String(req.headers["x-pressroom-gate"] ?? ""));
  return want.length >= 16 && got.length === want.length && timingSafeEqual(got, want);
}

const sessionOf = (req: FastifyRequest) => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.cookie ?? "")?.[1];

export async function gate(req: FastifyRequest, reply: FastifyReply) {
  const pathname = (req.raw.url ?? "/").split("?")[0]!;
  reply.header("X-Robots-Tag", "noindex, nofollow").header("Referrer-Policy", "no-referrer").header("X-Content-Type-Options", "nosniff").header("X-Frame-Options", "DENY");
  if (pathname === "/api/health") return;
  if ((req.method === "GET" || req.method === "HEAD") && (SCREENS.test(pathname) || ASSET.test(pathname))) return;
  if (pathname.startsWith("/api/pressroom/")) {
    reply.header("Cache-Control", "no-store");
    // A page of another site cannot add this header without the browser asking first.
    if (req.method !== "GET" && req.headers["x-pressroom"] !== "1") return reply.code(403).send({ error: "Odśwież stronę i spróbuj jeszcze raz." });
    if (!OPEN_API.has(pathname) && !(await loggedIn(req))) return reply.code(401).send({ error: "Zaloguj się." });
    return;
  }
  return reply.code(404).type("text/plain; charset=utf-8").header("Cache-Control", "no-store").send("Nie ma takiej strony.");
}

const loggedIn = async (req: FastifyRequest) => (gateSecret() ? throughProxy(req) : auth.validSession(sessionOf(req)));

/** With a login in front, the password of the panel does not exist: nobody can claim it from inside the network. */
function passwordLogin() {
  if (gateSecret()) throw new UserError("Tutaj loguje się w oknie przeglądarki.");
}

async function setSession(reply: FastifyReply, token: string | null) {
  const days = Number((await settings()).sessionDays);
  const secure = config.siteUrl.startsWith("https:") ? "; Secure" : "";
  reply.header("Set-Cookie", `${COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=${token ? days * 86400 : 0}`);
}

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

function file(reply: FastifyReply, name: string, cache: string) {
  const full = path.join(WEB, name);
  if (!full.startsWith(WEB + path.sep) || !existsSync(full) || !statSync(full).isFile()) return reply.code(404).send("Nie ma takiej strony.");
  return reply.type(TYPES[path.extname(full)] ?? "application/octet-stream").header("Cache-Control", cache).send(createReadStream(full));
}

export async function banner() {
  const cfg = await settings();
  const chosen = await models.activities();
  const list = await models.providers();
  const priced = await models.prices();
  const needed = ["ocena", "pisanie", "porzadkowanie", "laczenie", "podobienstwo"] as const;
  const missingPrice = [...new Set(Object.values(chosen).filter((c) => !priced.some((p) => p.provider_id === c!.providerId && p.model === c!.model)).map((c) => c!.model))];
  const used = await totals(String(cfg.timezone));
  const day = await dailyLimit(cfg);
  const month = Number(cfg.monthlyLimitPln);
  const [blocked] = await sql<{ day: boolean; month: boolean }[]>`
    SELECT bool_or(processing_error LIKE '%(limit dzienny)%') AS day, bool_or(processing_error LIKE '%(limit miesieczny)%') AS month
    FROM articles WHERE processing_state = 'new'`;
  const [backlog] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM pr_articles p JOIN articles a ON a.id = p.article_id WHERE p.waiting_click AND NOT p.allowed AND NOT a.backfill`;
  const warn = Number(cfg.warnPercent) / 100;
  return {
    noKey: !list.some((p) => p.key_enc),
    noModel: needed.filter((a) => !chosen[a]).map((a) => ACTIVITIES.find((x) => x.key === a)!.label),
    missingPrice,
    limit: used.today >= day || blocked?.day ? "dzienny" : used.month >= month || blocked?.month ? "miesieczny" : null,
    near: used.today >= day * warn || used.month >= month * warn,
    today: used.today, dayLimit: day, month: used.month, monthLimit: month,
    backlog: backlog!.n,
  };
}

async function newsScreen(seen: boolean) {
  const cfg = await settings();
  const visit = await news.visit(cfg, new Date(), seen);
  const all = await news.since(visit.boundary);
  const { short, rest } = news.split(all, cfg);
  const started = await catchupFor(visit.boundary);
  // A summary cut off by a restart is taken up again.
  const from = visit.away ?? (started && !started.done ? started.from_at : null);
  if (from) void writeCatchup(from, started?.to_at).catch((error) => console.error("catchup", String(error)));
  // The summary stays on screen for the whole visit that started with it.
  const row = await catchupFor(visit.boundary);
  const away = !!visit.away || !!row;
  const catchup = away ? { ready: !!row?.done, items: row?.items ?? [], written: row?.written ?? false } : null;
  return { since: visit.boundary, canUndo: !!visit.previous, total: all.length, short, restCount: rest.length, catchup, collection: await news.collectionStatus(cfg), timezone: cfg.timezone };
}

async function modelsScreen() {
  return {
    providers: (await models.providers()).map(({ key_enc, ...p }) => ({ ...p, hasKey: !!key_enc })),
    activities: ACTIVITIES.map((a) => ({ ...a })),
    chosen: await models.activities(),
    prices: await models.prices(),
    suggestions: String((await settings()).providerSuggestions).split("\n").map((line) => {
      const at = line.indexOf("=");
      return { name: line.slice(0, at).trim(), baseUrl: line.slice(at + 1).trim() };
    }).filter((s) => s.name && s.baseUrl),
  };
}

async function settingChanged(key: string) {
  // A newly set daily limit counts from now, also on a day when it was raised by hand.
  if (key === "dailyLimitPln") await sql`DELETE FROM pr_limit_override`;
  // A raised limit lets the waiting items through at once.
  if (/Limit|usdPln|timezone|freshness/.test(key)) await models.wakeWaiting();
}

export function registerRoutes(app: FastifyInstance): void {
  app.get("/", (_req, reply) => file(reply, "index.html", "no-store"));
  for (const route of ["/logowanie", "/sledzone", "/zapisane", "/archiwum", "/zrodla", "/zrodla/dodaj", "/stan", "/ustawienia", "/ustawienia/:part", "/sprawa/:key"]) {
    app.get(route, (_req, reply) => file(reply, "index.html", "no-store"));
  }
  app.get("/assets/:name", (req, reply) => file(reply, `assets/${(req.params as { name: string }).name}`, "private, max-age=31536000, immutable"));
  app.get("/ikona.svg", (_req, reply) => file(reply, "ikona.svg", "private, max-age=86400"));

  type Handler = (input: { body: any; params: any; query: any; req: FastifyRequest; reply: FastifyReply }) => Promise<unknown>;
  const route = (method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, handler: Handler) =>
    app.route({
      method, url: `/api/pressroom${url}`,
      handler: async (req, reply) => {
        try {
          return await handler({ body: (req.body ?? {}) as any, params: req.params as any, query: req.query as any, req, reply }) ?? { ok: true };
        } catch (error) {
          if (error instanceof UserError) return reply.code(400).send({ error: error.message });
          req.log.error({ err: error }, "pressroom request failed");
          return reply.code(500).send({ error: "Coś poszło nie tak. Spróbuj jeszcze raz." });
        }
      },
    });
  const id = (v: unknown) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1) throw new UserError("Nie ma takiej pozycji.");
    return n;
  };

  route("GET", "/session", async ({ req }) => ({ proxy: !!gateSecret(), hasOwner: !!gateSecret() || await auth.hasOwner(), loggedIn: await loggedIn(req) }));
  route("POST", "/setup", async ({ body, reply }) => { passwordLogin(); await setSession(reply, await auth.createOwner(String(body.password ?? ""))); });
  route("POST", "/login", async ({ body, reply }) => { passwordLogin(); await setSession(reply, await auth.login(String(body.password ?? ""))); });
  route("POST", "/logout", async ({ req, reply }) => { await auth.endSession(sessionOf(req)); await setSession(reply, null); });
  route("POST", "/password", async ({ body, reply }) => { passwordLogin(); await setSession(reply, await auth.changePassword(String(body.current ?? ""), String(body.next ?? ""))); });

  route("GET", "/banner", banner);
  route("GET", "/news", ({ query }) => newsScreen(query.tlo !== "1"));
  route("GET", "/news/rest", async () => {
    const cfg = await settings();
    const [row] = await sql<{ boundary: Date }[]>`SELECT boundary FROM pr_visit`;
    return { rest: row ? news.split(await news.since(row.boundary), cfg).rest : [] };
  });
  route("POST", "/news/reviewed", () => news.markReviewed());
  route("POST", "/news/undo", () => news.undoReviewed());
  route("GET", "/story/:key", ({ params }) => news.storyDetail(params.key));
  route("POST", "/story/separate", ({ body }) => news.separate(String(body.articleId ?? "")));
  route("GET", "/marked/:kind", async ({ params }) => ({ stories: await news.marked(params.kind === "save" ? "save" : "follow") }));
  route("POST", "/mark", ({ body }) => news.mark(String(body.kind), String(body.key ?? ""), body.on !== false, String(body.label ?? "")));
  route("GET", "/less", async () => ({ less: await news.lessList() }));
  route("GET", "/archive", async ({ query }) => ({ stories: await news.archive(String(query.q ?? ""), String(query.from ?? ""), String(query.to ?? "")) }));

  route("GET", "/settings", async () => ({ sections: SECTIONS, defs: SETTINGS, values: await settings() }));
  route("PUT", "/settings/:key", async ({ params, body }) => {
    await saveSetting(params.key, body.value);
    await settingChanged(params.key);
  });
  route("DELETE", "/settings/:key", async ({ params }) => { await resetSetting(params.key); await settingChanged(params.key); });

  route("GET", "/models", modelsScreen);
  route("POST", "/models/simple", ({ body }) => models.saveSimple({ providerId: body.providerId ? id(body.providerId) : null,
    name: String(body.name ?? ""), baseUrl: String(body.baseUrl ?? ""), key: String(body.key ?? ""), textModel: String(body.textModel ?? ""), embedModel: String(body.embedModel ?? "") }));
  route("POST", "/providers", async ({ body }) => {
    const providerId = await models.addProvider({ name: String(body.name ?? ""), baseUrl: String(body.baseUrl ?? ""), key: String(body.key ?? "") });
    return { id: providerId, check: await models.checkProvider(providerId) };
  });
  route("PATCH", "/providers/:id", ({ params, body }) => models.updateProvider(id(params.id), body));
  route("DELETE", "/providers/:id", ({ params }) => models.deleteProvider(id(params.id)));
  route("POST", "/providers/:id/check", ({ params }) => models.checkProvider(id(params.id)));
  route("PUT", "/activities/:activity", ({ params, body }) => models.chooseModel(params.activity, body.providerId ? id(body.providerId) : null, String(body.model ?? "")));
  route("PUT", "/prices", ({ body }) => models.savePrice(id(body.providerId), String(body.model ?? ""), body.input, body.output));

  route("GET", "/costs", costReport);
  route("POST", "/limit/today", async ({ body }) => { await raiseToday(body.limit); await models.wakeWaiting(); });

  route("GET", "/prompts", async () => ({
    prompts: await Promise.all(Object.entries(PROMPTS).map(async ([name, p]) => ({
      name, label: p.label, help: p.help, ...(await prompt(name as keyof typeof PROMPTS)), history: await promptHistory(name as keyof typeof PROMPTS), original: p.text,
    }))),
  }));
  route("PUT", "/prompts/:name", async ({ params, body }) => ({ version: await savePrompt(params.name, String(body.text ?? "")) }));
  route("POST", "/prompts/:name/revert", async ({ params, body }) => {
    if (!isPromptName(params.name)) throw new UserError("Nie ma takiego polecenia.");
    return { version: await revertPrompt(params.name, Number(body.version ?? 0)) };
  });

  route("GET", "/sources", async () => ({ sources: await sources.listSources(), import: await sources.importState(), startCount: sources.startList().length }));
  route("POST", "/sources/discover", ({ body }) => sources.discover(String(body.address ?? "")));
  route("POST", "/sources", async ({ body }) => {
    const kind = body.kind === "web_list" ? "web_list" as const : "rss" as const;
    const config = (body.config ?? {}) as Record<string, unknown>;
    sources.cleanAddress(String(config.url ?? (String(config.feedUrl ?? "").startsWith("http://rsshub") ? "https://rsshub.example" : config.feedUrl) ?? ""));
    const result = await sources.addSource({ name: String(body.name ?? ""), kind, config, weight: body.weight, group: String(body.group ?? ""), terms: String(body.terms ?? ""), siteUrl: body.siteUrl ? sources.cleanAddress(String(body.siteUrl)) : undefined });
    return result;
  });
  route("POST", "/sources/import", () => sources.importStartList());
  route("PATCH", "/sources/:id", ({ params, body }) => sources.editSource(params.id, body));
  route("POST", "/sources/:id/enabled", ({ params, body }) => sources.setEnabled(params.id, body.enabled === true, "Wstrzymane przez Ciebie."));
  route("POST", "/sources/:id/try", ({ params }) => sources.tryNow(params.id));

  route("GET", "/status", status);
  route("POST", "/backlog", async () => ({ count: await allowBacklog() }));
  route("POST", "/repair", ({ body }) => event("naprawa", String(body.note ?? "Ręczna naprawa")));
}
