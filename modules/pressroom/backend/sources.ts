// Sources: finding a feed behind an address, previews, adding, the start list, health in plain words.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { createSource, findDuplicateSource, previewSource } from "@aihot/backend/admin/sources";
import { sql } from "@aihot/backend/db";
import { DEFAULT_UA, forEachConcurrent, guardedFetch } from "@aihot/backend/lib/http-fetch";
import { enqueue, QUEUES } from "@aihot/backend/jobs/queue";
import { settings, UserError, type Settings } from "./settings.ts";

export const WEIGHTS = { pierwotne: "T1", oficjalne: "T1_5", media: "T2" } as const;
export type Weight = keyof typeof WEIGHTS;
export const weightOfTier = (tier: string): Weight => (tier === "T1" ? "pierwotne" : tier === "T1_5" ? "oficjalne" : "media");

export interface FeedOption {
  kind: "rss" | "web_list";
  config: Record<string, unknown>;
  label: string;
  count: number;
  undated: boolean;
  items: { title: string; url: string; publishedAt: string | null }[];
}

/** Why an address could not be read, as a person would say it. */
export function reason(error: unknown): string {
  const text = `${(error as Error)?.message ?? error} ${String((error as Error)?.cause ?? "")}`;
  if (/private|internal address|not allowed|blocked address|non-public|reserved|loopback/i.test(text)) return "To adres wewnętrzny albo niedozwolony — z takich nie pobieramy.";
  if (/\b(401|407)\b|sign-in|login/i.test(text)) return "Strona wymaga logowania.";
  if (/\b(403|429|451)\b|captcha|cloudflare|challenge/i.test(text)) return "Strona blokuje automaty.";
  if (/\b(404|410)\b/.test(text)) return "Pod tym adresem nie ma już takiej strony.";
  if (/\b5\d\d\b/.test(text)) return "Serwer źródła ma awarię.";
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(text)) return "Taki adres nie istnieje.";
  if (/abort|timeout|timed out|ETIMEDOUT/i.test(text)) return "Strona nie odpowiada.";
  if (/certificate|CERT_/i.test(text)) return "Strona ma nieprawidłowe zabezpieczenie połączenia.";
  if (/ECONNREFUSED|ECONNRESET|socket|fetch failed/i.test(text)) return "Nie da się połączyć ze stroną.";
  if (/XML|feed|parse|no items|empty/i.test(text)) return "Pod tym adresem nie ma czytelnej listy wpisów.";
  return "Nie udało się odczytać wpisów z tego adresu.";
}

export function cleanAddress(value: string): string {
  let text = value.trim();
  if (!text) throw new UserError("Wklej adres strony.");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;
  let url: URL;
  try { url = new URL(text); }
  catch { throw new UserError("To nie wygląda na adres strony."); }
  const host = url.hostname;
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || !host.includes(".")
    || /^(localhost|.*\.local|.*\.internal|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(host)) {
    throw new UserError("To adres wewnętrzny albo nieprawidłowy. Podaj zwykły adres strony, np. https://przyklad.pl.");
  }
  return url.href;
}

async function preview(kind: "rss" | "web_list", config: Record<string, unknown>, label: string): Promise<FeedOption> {
  const r = await previewSource({ id: "probe", kind, config });
  const items = r.items.filter((i) => i.title && i.url);
  if (!items.length) throw new Error("no items");
  return {
    kind, config, label, count: r.count, undated: items.every((i) => !i.publishedAt),
    items: items.slice(0, 5).map((i) => ({ title: i.title, url: i.url, publishedAt: i.publishedAt ? new Date(i.publishedAt).toISOString() : null })),
  };
}

async function page(url: string) {
  const res = await guardedFetch(url, { headers: { "user-agent": DEFAULT_UA }, timeoutMs: 20_000, truncate: true });
  if (res.status >= 400) throw new Error(`HTTP ${res.status}`);
  return { html: res.text(), url: res.url || url, type: res.headers.get("content-type") ?? "" };
}

const TYPICAL = ["/feed", "/rss", "/rss.xml", "/feed.xml", "/atom.xml", "/index.xml", "/feed/rss"];

function declaredFeeds(html: string, base: string): { url: string; label: string }[] {
  const $ = cheerio.load(html);
  const out: { url: string; label: string }[] = [];
  $('link[rel~="alternate"]').each((_i, el) => {
    const type = $(el).attr("type") ?? "";
    const href = $(el).attr("href");
    if (!href || !/rss|atom/i.test(type)) return;
    const url = new URL(href, base).href;
    if (!/comments\/feed|oembed/i.test(url)) out.push({ url, label: $(el).attr("title")?.trim() || "Kanał ze strony" });
  });
  return out;
}

/** RSSHub publishes which of its routes serve which pages. */
export async function rsshubRoutes(address: URL, base: string): Promise<{ url: string; label: string }[]> {
  try {
    const res = await fetch(`${base}/api/radar/rules`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    const rules = (await res.json()) as Record<string, any>;
    const labels = address.hostname.split(".");
    const found: { url: string; label: string; weight: number }[] = [];
    for (let i = 0; i <= labels.length - 2; i++) {
      const site = rules[labels.slice(i).join(".")];
      if (!site) continue;
      const sub = labels.slice(0, i).join(".") || ".";
      for (const rule of [...(site[sub] ?? []), ...(sub === "www" ? site["."] ?? [] : [])]) {
        for (const pattern of [rule.source].flat()) {
          if (typeof pattern !== "string" || typeof rule.target !== "string") continue;
          const names: string[] = [];
          const re = new RegExp(`^${pattern.split("?")[0]!.replace(/\/$/, "").replace(/[.+()]/g, "\\$&").replace(/:(\w+)\??/g, (_m, n) => { names.push(n); return "([^/]+)"; }).replace(/\*/g, ".*")}/?$`);
          const m = re.exec(address.pathname.replace(/\/$/, "") || "/");
          if (!m) continue;
          const target = rule.target.replace(/\/:(\w+)\??/g, (_x: string, n: string) => {
            const at = names.indexOf(n);
            return at >= 0 ? `/${m[at + 1]}` : "";
          });
          found.push({ url: `${base}${target}`, label: rule.title ?? "Pomocnik dla stron bez kanału", weight: pattern.length });
        }
      }
    }
    return found.sort((a, b) => b.weight - a.weight).slice(0, 3);
  } catch {
    return [];
  }
}

const LIST_SELECTORS = ["article h2 a[href]", "article h3 a[href]", "main h2 a[href]", "main h3 a[href]", "h2 a[href]", "h3 a[href]", "article a[href]", "main li a[href]", "[class*=news] a[href]", "[class*=post] a[href]"];

/** Reading the list off the page itself, when there is no feed. */
async function webList(url: string, html: string): Promise<FeedOption | null> {
  const $ = cheerio.load(html);
  const host = new URL(url).hostname.replace(/^www\./, "");
  for (const selector of LIST_SELECTORS) {
    const links = new Set<string>();
    $(selector).each((_i, el) => {
      const href = $(el).attr("href");
      const title = $(el).text().replace(/\s+/g, " ").trim();
      if (!href || title.length < (/\p{Script=Han}/u.test(title) ? 8 : 25)) return;
      try {
        const link = new URL(href, url);
        if (link.hostname.replace(/^www\./, "") === host && link.pathname.length > 1) links.add(link.href);
      } catch { /* a broken link */ }
    });
    if (links.size < 5) continue;
    try { return await preview("web_list", { url, parseMode: "html", itemSelector: selector }, "Lista czytana prosto ze strony"); }
    catch { /* the next selector */ }
  }
  return null;
}

export async function discover(value: string): Promise<{ options: FeedOption[]; problem: string | null; title: string; duplicate?: { id: string; name: string } }> {
  const address = cleanAddress(value);
  const cfg = await settings();
  const options: FeedOption[] = [];
  let title = "";
  let failure: unknown = null;
  // The address may be the feed itself.
  try { options.push(await preview("rss", { feedUrl: address }, "Ten adres to kanał z wpisami")); }
  catch (error) { failure = error; }
  let html = "";
  let base = address;
  try {
    const got = await page(address);
    html = got.html;
    base = got.url;
    title = cheerio.load(html)("title").first().text().replace(/\s+/g, " ").trim().slice(0, 100);
  } catch (error) {
    failure = error;
  }
  const tried = new Set([address]);
  const attempt = async (list: { url: string; label: string }[], stopAt: number) => {
    for (const c of list) {
      if (options.length >= stopAt) return;
      if (tried.has(c.url)) continue;
      tried.add(c.url);
      try {
        const option = await preview("rss", { feedUrl: c.url }, c.label);
        if (!options.some((o) => o.items[0]?.url === option.items[0]?.url)) options.push(option);
      } catch { /* not a feed */ }
    }
  };
  if (!options.length && html) await attempt(declaredFeeds(html, base).slice(0, 6), 4);
  if (!options.length) {
    const root = new URL(base);
    const dir = root.pathname.replace(/\/$/, "");
    await attempt([...(dir ? TYPICAL.map((p) => `${root.origin}${dir}${p}`) : []), ...TYPICAL.map((p) => `${root.origin}${p}`)].map((url) => ({ url, label: "Kanał pod typowym adresem" })), 1);
  }
  if (!options.length) await attempt(await rsshubRoutes(new URL(base), String(cfg.rsshubUrl)), 2);
  if (!options.length && html) {
    const list = await webList(base, html);
    if (list) options.push(list);
  }
  for (const o of options) {
    const dup = await findDuplicateSource(o.kind, o.config);
    if (dup) return { options: [], problem: null, title, duplicate: { id: dup.id, name: dup.name } };
  }
  let problem: string | null = null;
  if (!options.length) {
    const scripts = (html.match(/<script/gi)?.length ?? 0) > 3 && cheerio.load(html)("a[href]").length < 15;
    problem = !html ? reason(failure)
      : scripts ? "Strona pokazuje treść dopiero w przeglądarce i nie ma kanału z wpisami."
      : "Na stronie nie ma kanału z wpisami ani listy, którą dałoby się odczytać.";
  }
  return { options, problem, title };
}

/** One publisher counts once, however many of its channels we read. */
export function publisherOf(address: string): string {
  const url = new URL(address);
  const host = url.hostname.replace(/^www\./, "");
  if (/(^|\.)(github\.com|reddit\.com|youtube\.com|medium\.com|substack\.com|rsshub)$/.test(host)) return `${host}/${url.pathname.split("/").filter(Boolean).slice(0, 2).join("/")}`;
  const labels = host.split(".");
  const two = labels.length > 2 && labels.at(-1)!.length === 2 && /^(com|co|org|net|gov|edu|ac)$/.test(labels.at(-2)!);
  return labels.slice(two ? -3 : -2).join(".");
}

export interface NewSource {
  name: string;
  kind: "rss" | "web_list";
  config: Record<string, unknown>;
  weight: Weight;
  group?: string;
  terms?: string;
  siteUrl?: string;
  origin?: "recznie" | "lista";
}

function slug(name: string): string {
  const base = name.normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/gi, "l").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "zrodlo";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function addSource(input: NewSource, cfg?: Settings): Promise<{ id: string; duplicate?: { id: string; name: string } }> {
  const c = cfg ?? await settings();
  const name = input.name.trim().slice(0, 200);
  if (!name) throw new UserError("Wpisz nazwę źródła.");
  if (!(input.weight in WEIGHTS)) throw new UserError("Wybierz wagę źródła.");
  const site = input.siteUrl || String(input.config.feedUrl ?? input.config.url);
  const config = { ...input.config, _aihot: { initialBackfillLimit: Number(c.backfillCount) } };
  const id = slug(name);
  const result = await createSource({
    id, name, kind: input.kind, config, tier: WEIGHTS[input.weight], owner_entity_id: publisherOf(site),
    interval_minutes: Math.max(Number(c.minIntervalMinutes), Number(c.newSourceMinutes)), site_fulltext: false,
  }, "wlasciciel");
  if (!result.created) return { id: result.duplicate.id, duplicate: { id: result.duplicate.id, name: result.duplicate.name } };
  await sql`INSERT INTO pr_source_meta (source_id, grp, terms, site_url, origin)
    VALUES (${id}, ${input.group?.trim() ?? ""}, ${input.terms?.trim() ?? ""}, ${input.siteUrl ?? ""}, ${input.origin ?? "recznie"})`;
  return { id };
}

export async function setEnabled(id: string, enabled: boolean, pauseReason: string | null = null): Promise<void> {
  const [before] = await sql<{ enabled: boolean }[]>`SELECT enabled FROM sources WHERE id = ${id}`;
  const [row] = await sql`UPDATE sources SET enabled = ${enabled}, fail_count = 0, health = 'ok', last_error = NULL,
    next_fetch_at = now(), updated_at = now() WHERE id = ${id} RETURNING id`;
  if (!row) throw new UserError("Nie ma takiego źródła.");
  // What appeared while a source was paused belongs to the archive, not to the news.
  await sql`UPDATE pr_source_meta SET pause_reason = ${enabled ? null : pauseReason}, resumed_at = CASE WHEN ${enabled && before?.enabled === false} THEN now() ELSE resumed_at END WHERE source_id = ${id}`;
}

export async function editSource(id: string, input: { name?: string; weight?: Weight; group?: string; terms?: string }): Promise<void> {
  const tier = input.weight ? WEIGHTS[input.weight] : null;
  if (input.weight && !tier) throw new UserError("Wybierz wagę źródła.");
  const [row] = await sql`UPDATE sources SET name = coalesce(${input.name?.trim() || null}, name), tier = coalesce(${tier}, tier), updated_at = now() WHERE id = ${id} RETURNING id`;
  if (!row) throw new UserError("Nie ma takiego źródła.");
  await sql`UPDATE pr_source_meta SET grp = coalesce(${input.group ?? null}, grp), terms = coalesce(${input.terms ?? null}, terms) WHERE source_id = ${id}`;
}

export async function tryNow(id: string): Promise<{ ok: boolean; message: string }> {
  const [s] = await sql<{ kind: "rss" | "web_list"; config: Record<string, unknown> }[]>`SELECT kind, config FROM sources WHERE id = ${id}`;
  if (!s) throw new UserError("Nie ma takiego źródła.");
  const { _aihot, ...config } = s.config;
  try {
    const found = await preview(s.kind, config, "");
    await setEnabled(id, true);
    await enqueue(QUEUES.fetchSource, { sourceId: id, force: true }, { singletonKey: `manual:${id}` });
    return { ok: true, message: `Działa. Widać ${found.count} wpisów, pobieramy.` };
  } catch (error) {
    const why = reason(error);
    await sql`UPDATE pr_source_meta SET pause_reason = CASE WHEN (SELECT enabled FROM sources WHERE id = ${id}) THEN pause_reason ELSE ${why} END WHERE source_id = ${id}`;
    return { ok: false, message: why };
  }
}

export interface SourceView {
  id: string;
  name: string;
  group: string;
  weight: Weight;
  terms: string;
  address: string;
  enabled: boolean;
  problem: string | null;
  silent: string | null;
  lastItemAt: Date | null;
  lastOkAt: Date | null;
}

export async function listSources(): Promise<SourceView[]> {
  const cfg = await settings();
  const rows = await sql<{
    id: string; name: string; grp: string | null; tier: string; terms: string | null; config: Record<string, any>; enabled: boolean; health: string; fail_count: number;
    last_error: string | null; last_ok_at: Date | null; pause_reason: string | null; last_item: Date | null; gap_days: number | null; site_url: string | null;
  }[]>`
    SELECT s.id, s.name, m.grp, s.tier, m.terms, s.config, s.enabled, s.health, s.fail_count, s.last_error, s.last_ok_at, m.pause_reason, m.site_url,
      a.last_item, a.gap_days
    FROM sources s LEFT JOIN pr_source_meta m ON m.source_id = s.id
    LEFT JOIN LATERAL (
      SELECT max(at) AS last_item, percentile_cont(0.5) WITHIN GROUP (ORDER BY gap) AS gap_days FROM (
        SELECT coalesce(published_at, discovered_at) AS at,
               extract(epoch FROM coalesce(published_at, discovered_at) - lag(coalesce(published_at, discovered_at)) OVER (ORDER BY coalesce(published_at, discovered_at))) / 86400 AS gap
        FROM (SELECT published_at, discovered_at FROM articles WHERE source_id = s.id ORDER BY discovered_at DESC LIMIT 30) r
      ) g
    ) a ON true
    ORDER BY m.grp, s.name`;
  return rows.map((r) => {
    // "unknown" is a source that passed its trial and has not had its turn yet.
    const failing = r.enabled && (r.health === "degraded" || r.health === "failing" || r.fail_count > 0);
    let silent: string | null = null;
    if (r.enabled && !failing && r.last_item) {
      const days = (Date.now() - r.last_item.getTime()) / 86_400_000;
      if (days > Math.max(Number(cfg.silentMinDays), Number(cfg.silentFactor) * (r.gap_days ?? 0))) silent = `Milczy od ${Math.round(days)} dni, dłużej niż zwykle.`;
    }
    return {
      id: r.id, name: r.name, group: r.grp ?? "", weight: weightOfTier(r.tier), terms: r.terms ?? "",
      address: String(r.config.feedUrl ?? r.config.url ?? ""), enabled: r.enabled,
      problem: !r.enabled ? r.pause_reason ?? "Wstrzymane przez Ciebie." : failing ? reason(r.last_error ?? "") : null,
      silent, lastItemAt: r.last_item, lastOkAt: r.last_ok_at,
    };
  });
}

interface StartEntry {
  grupa: string;
  nazwa: string;
  strona: string;
  kanal: string | null;
  waga: "pierwotne" | "media";
}

export const startList = (): StartEntry[] =>
  JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../docs/zrodla-startowe.json"), "utf8")).zrodla;

export interface ImportState {
  running: boolean;
  done: number;
  total: number;
  working: number;
  paused: number;
}

export async function importState(): Promise<ImportState | null> {
  const [row] = await sql<{ value: ImportState; updated_at: Date }[]>`SELECT value, updated_at FROM pr_state WHERE key = 'import'`;
  if (!row) return null;
  // A restart in the middle leaves "running" behind: nothing has moved for a while.
  return { ...row.value, running: row.value.running && Date.now() - row.updated_at.getTime() < 5 * 60_000 };
}

async function saveImport(state: ImportState) {
  await sql`INSERT INTO pr_state (key, value) VALUES ('import', ${sql.json(state as never)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

async function importOne(entry: StartEntry, cfg: Settings): Promise<boolean> {
  const meta = { weight: entry.waga, group: entry.grupa, siteUrl: entry.strona, origin: "lista" as const, name: entry.nazwa };
  let found: FeedOption | null = null;
  let why = "";
  try {
    if (entry.kanal) {
      try { found = await preview("rss", { feedUrl: entry.kanal }, ""); }
      catch (error) { why = reason(error); }
    } else {
      const result = await discover(entry.strona);
      if (result.duplicate) return true;
      found = result.options[0] ?? null;
      why = result.problem ?? "";
    }
  } catch (error) {
    why = error instanceof UserError ? error.message : reason(error);
  }
  // Addresses are neither invented nor replaced: what does not work is kept as given, paused, with the reason.
  const added = await addSource({ ...meta, kind: found?.kind ?? "rss", config: found?.config ?? { feedUrl: entry.kanal ?? entry.strona } }, cfg);
  if (!found && !added.duplicate) await setEnabled(added.id, false, why || "Nie udało się odczytać wpisów.");
  return !!found;
}

export async function importStartList(): Promise<void> {
  if ((await importState())?.running) throw new UserError("Wczytywanie listy już trwa.");
  const have = await sql<{ site_url: string; name: string }[]>`SELECT m.site_url, s.name FROM pr_source_meta m JOIN sources s ON s.id = m.source_id WHERE m.origin = 'lista'`;
  const known = new Set(have.map((h) => `${h.name}|${h.site_url}`));
  const list = startList().filter((e) => !known.has(`${e.nazwa}|${e.strona}`));
  if (!list.length) throw new UserError("Lista startowa jest już wczytana.");
  const cfg = await settings();
  const state: ImportState = { running: true, done: 0, total: list.length, working: 0, paused: 0 };
  await saveImport(state);
  void forEachConcurrent(list, 6, async (entry) => {
    try {
      if (await importOne(entry, cfg)) state.working++;
      else state.paused++;
    } catch (error) {
      console.error(JSON.stringify({ level: "error", msg: "import failed for one source", source: entry.nazwa, err: String(error).slice(0, 300) }));
      state.paused++;
    }
    state.done++;
    await saveImport(state);
  }).finally(async () => {
    state.running = false;
    await saveImport(state);
  });
}
