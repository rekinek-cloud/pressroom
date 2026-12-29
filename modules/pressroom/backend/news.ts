// The News screen: stories since the owner's last visit, ordered by rules (no model call).
import { sql } from "@aihot/backend/db";
import { detachFromFact } from "@aihot/backend/events/corrections";
import { settings, UserError, type Settings } from "./settings.ts";

interface Row {
  key: string;
  article_id: string;
  title: string;
  summary: string | null;
  original_title: string | null;
  url: string;
  score: number | null;
  appeared_at: Date;
  at: Date;
  fact_id: number | null;
  source_id: string;
  source_name: string;
  publisher: string;
  tier: string;
  topic: string | null;
  ad: boolean | null;
}

export interface Story {
  key: string;
  title: string;
  summary: string;
  sources: number;
  mainSource: string;
  mainSourceId: string;
  at: Date;
  topic: string;
  badge: "Tylko jedno źródło" | "Źródło pierwotne" | null;
  update: boolean;
  followed: boolean;
  saved: boolean;
  lowered: boolean;
  score: number;
  why: string;
}

// One reader-facing article with what the screens need. Archive imports and the unprocessed backlog stay out of the news.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a postgres.js fragment
const items = (where: any, news: boolean) => sql<Row[]>`
  SELECT coalesce('s' || p.story_id, 'a' || p.article_id) AS key, p.article_id, p.title, p.summary, p.original_title, p.url, p.score,
    coalesce((SELECT min(x.created_at) FROM analyses x WHERE x.article_id = p.article_id AND x.model <> '-'), p.discovered_at) AS appeared_at,
    coalesce(p.published_at, p.discovered_at) AS at, p.fact_id, p.source_id, s.name AS source_name, coalesce(s.owner_entity_id, s.id) AS publisher, coalesce(pa.tier, s.tier) AS tier,
    an.output->>'topic' AS topic, (an.output->'pr'->>'ad')::boolean AS ad
  FROM publications p
  JOIN sources s ON s.id = p.source_id
  LEFT JOIN analyses an ON an.id = p.analysis_id
  LEFT JOIN pr_articles pa ON pa.article_id = p.article_id
  WHERE p.visibility = 'public' AND p.eligible
    ${news ? sql`AND NOT p.backfill AND NOT coalesce(pa.waiting_click, false)` : sql``} AND ${where}`;

const ofKeys = (keys: string[]) => {
  const stories = keys.filter((k) => k.startsWith("s")).map((k) => Number(k.slice(1)));
  const articles = keys.filter((k) => k.startsWith("a")).map((k) => k.slice(1));
  return sql`(p.story_id = ANY(${stories}::bigint[]) OR (p.story_id IS NULL AND p.article_id = ANY(${articles}::text[])))`;
};

const plural = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

export function why(s: { followed: boolean; lowered: boolean; update: boolean; sources: number; score: number; primary: boolean; at: Date }, now = Date.now()): string {
  const hours = Math.max(1, Math.round((now - s.at.getTime()) / 3600_000));
  const age = hours < 48 ? `${hours} ${plural(hours, "godzinę", "godziny", "godzin")}` : `${Math.round(hours / 24)} dni`;
  const newsrooms = s.sources === 1 ? "Pisze o tym 1 redakcja" : `Pisze o tym ${s.sources} ${plural(s.sources, "redakcja", "redakcje", "redakcji")}`;
  let text = `${newsrooms}, a sprawa ma ${age}. Ocena ważności: ${s.score} na 100.`;
  if (s.primary) text += " Mamy informację prosto od źródła.";
  if (s.update) text += " Wraca, bo pojawiły się nowe fakty.";
  if (s.followed) {
    text = s.update && !s.lowered ? `Śledzisz tę sprawę i są w niej nowe fakty, więc jest na górze. ${text}`
      : `Śledzisz tę sprawę. ${s.lowered ? "" : "Wróci na górę, gdy pojawią się nowe fakty. "}${text}`;
  }
  if (s.lowered) text = `Wybrano „Mniej takich”, więc jest niżej. ${text}`;
  return text;
}

/**
 * „Śledź” and „Zapisz” are pinned to a report (pr_marks.key is its id), whose story is worked out when read: joining,
 * merging and separating cannot lose them.
 */
async function marks() {
  const rows = await sql<{ kind: string; key: string }[]>`
    SELECT kind, key FROM pr_marks WHERE kind IN ('less_source', 'less_topic')
    UNION ALL
    SELECT m.kind, coalesce('s' || p.story_id, 'a' || p.article_id) FROM pr_marks m JOIN publications p ON p.article_id = m.key
    WHERE m.kind IN ('follow', 'save')`;
  const of = (kind: string) => new Set(rows.filter((r) => r.kind === kind).map((r) => r.key));
  return { follow: of("follow"), save: of("save"), lessSource: of("less_source"), lessTopic: of("less_topic") };
}

/** The report a story is told by: the primary source's, else the highest rated, with a written summary. */
function lead(rows: Row[]): Row {
  const rank = (r: Row) => (r.topic ? 1000 : 0) + (r.tier === "T1" ? 500 : 0) + Number(r.score ?? 0);
  return rows.reduce((best, r) => (rank(r) > rank(best) ? r : best));
}

export async function stories(rows: Row[], boundary: Date | null): Promise<Story[]> {
  const m = await marks();
  const byKey = new Map<string, Row[]>();
  for (const r of rows) byKey.set(r.key, [...(byKey.get(r.key) ?? []), r]);
  return [...byKey.entries()].map(([key, group]) => {
    const main = lead(group);
    const publishers = new Set(group.map((r) => r.publisher)).size;
    const score = Math.round(Math.max(...group.map((r) => Number(r.score ?? 0))));
    const primary = group.some((r) => r.tier === "T1");
    const before = boundary ? group.filter((r) => r.appeared_at <= boundary) : [];
    const update = before.length > 0;
    const first = new Date(Math.min(...group.map((r) => r.at.getTime())));
    const topic = main.topic ?? "Inne";
    const followed = m.follow.has(key);
    const lowered = m.lessSource.has(main.source_id) || m.lessTopic.has(topic);
    return {
      key, title: main.title, summary: main.summary ?? "", sources: publishers, mainSource: main.source_name, mainSourceId: main.source_id,
      at: new Date(Math.max(...group.map((r) => r.at.getTime()))), topic, update, followed, saved: m.save.has(key), lowered, score,
      badge: primary ? "Źródło pierwotne" as const : publishers === 1 ? "Tylko jedno źródło" as const : null,
      why: why({ followed, lowered, update, sources: publishers, score, primary, at: first }),
      ad: group.every((r) => r.ad === true),
    };
  });
}

const rank = (a: Story, b: Story) =>
  Number(b.followed && b.update) - Number(a.followed && a.update) || Number(a.lowered) - Number(b.lowered)
  || b.sources - a.sources || b.score - a.score || b.at.getTime() - a.at.getTime();

/**
 * The short list and everything else, lowest last. Single-source stories have limited room only against stories of
 * several newsrooms; places those leave empty go to the highest rated of the rest.
 */
export function split(all: (Story & { ad?: boolean })[], cfg: Settings): { short: Story[]; rest: Story[] } {
  const size = Number(cfg.shortListSize);
  const fit = all.filter((s) => !s.ad && !s.lowered).sort(rank);
  const singles = fit.filter((s) => s.sources === 1 && (s.score >= Number(cfg.singleSourceMinScore) || s.followed)).slice(0, Math.min(size, Number(cfg.singleSourceSlots)));
  const picked = [...fit.filter((s) => s.sources > 1).slice(0, size - singles.length), ...singles];
  const taken = new Set(picked);
  const fill = fit.filter((s) => !taken.has(s)).sort((a, b) => b.score - a.score || b.at.getTime() - a.at.getTime()).slice(0, size - picked.length);
  const short = [...picked, ...fill].sort(rank);
  const chosen = new Set(short.map((s) => s.key));
  const rest = all.filter((s) => !chosen.has(s.key)).sort((a, b) => Number(!!a.ad) - Number(!!b.ad) || rank(a, b));
  return { short, rest };
}

/** Stories with something that appeared after `boundary`; one already seen returns only with a new fact. */
export async function since(boundary: Date, until = new Date()): Promise<Story[]> {
  const fresh = await items(sql`p.article_id IN (SELECT article_id FROM analyses WHERE created_at > ${boundary} AND created_at <= ${until})`, true);
  const newRows = fresh.filter((r) => r.appeared_at > boundary);
  if (!newRows.length) return [];
  // Only a story of several reports can have older ones; a lone report is already here whole.
  const shared = [...new Set(newRows.filter((r) => r.key.startsWith("s")).map((r) => r.key))];
  const rows = [...newRows.filter((r) => !r.key.startsWith("s")), ...(shared.length ? await items(ofKeys(shared), true) : [])];
  const facts = new Map<string, { old: Set<number>; added: boolean; seen: boolean }>();
  for (const r of rows) {
    const f = facts.get(r.key) ?? { old: new Set<number>(), added: false, seen: false };
    if (r.appeared_at <= boundary) {
      f.seen = true;
      if (r.fact_id) f.old.add(Number(r.fact_id));
    }
    facts.set(r.key, f);
  }
  for (const r of rows) {
    if (r.appeared_at > boundary && r.fact_id && !facts.get(r.key)!.old.has(Number(r.fact_id))) facts.get(r.key)!.added = true;
  }
  return stories(rows.filter((r) => !facts.get(r.key)!.seen || facts.get(r.key)!.added), boundary);
}

/** `seen` is false for a refresh nobody asked for: it must not keep the visit going. */
export async function visit(cfg: Settings, now = new Date(), seen = true) {
  return sql.begin(async (tx) => {
    const [row] = await tx<{ boundary: Date; previous: Date | null; last_seen: Date }[]>`SELECT boundary, previous, last_seen FROM pr_visit FOR UPDATE`;
    if (!row) {
      const boundary = new Date(now.getTime() - 24 * 3600_000);
      await tx`INSERT INTO pr_visit (id, boundary, last_seen) VALUES (1, ${boundary}, ${now}) ON CONFLICT DO NOTHING`;
      return { boundary, previous: null, away: null as Date | null };
    }
    if (!seen) return { boundary: row.boundary, previous: row.previous, away: null };
    const gap = now.getTime() - row.last_seen.getTime();
    if (gap < Number(cfg.visitBreakHours) * 3600_000) {
      await tx`UPDATE pr_visit SET last_seen = ${now}`;
      return { boundary: row.boundary, previous: row.previous, away: null };
    }
    await tx`UPDATE pr_visit SET previous = boundary, boundary = last_seen, last_seen = ${now}`;
    return { boundary: row.last_seen, previous: row.boundary, away: gap >= Number(cfg.summaryAfterDays) * 86_400_000 ? row.last_seen : null };
  });
}

export async function markReviewed(): Promise<void> {
  await sql`UPDATE pr_visit SET previous = boundary, boundary = now(), last_seen = now()`;
}

export async function undoReviewed(): Promise<void> {
  await sql`UPDATE pr_visit SET boundary = previous, previous = NULL, last_seen = now() WHERE previous IS NOT NULL`;
}

export async function collectionStatus(cfg: Settings) {
  const [row] = await sql<{ at: Date | null }[]>`SELECT max(last_ok_at) AS at FROM sources WHERE enabled`;
  const limit = Math.max(Number(cfg.stoppedAfterMinutes), 3 * Number(cfg.minIntervalMinutes)) * 60_000;
  return { last: row!.at, stopped: !row!.at || Date.now() - row!.at.getTime() > limit };
}

/** The key a story has now: a lone report may have joined one since the screen was drawn, or stories were merged. */
async function currentKey(key: string): Promise<string> {
  if (!/^(s\d+|a[\w-]+)$/.test(key)) throw new UserError("Nie ma takiej sprawy.");
  if (key.startsWith("a")) {
    const [p] = await sql<{ story_id: number | null }[]>`SELECT story_id FROM publications WHERE article_id = ${key.slice(1)}`;
    return p?.story_id ? `s${p.story_id}` : key;
  }
  const [s] = await sql<{ id: number }[]>`SELECT merged_into AS id FROM stories WHERE id = ${Number(key.slice(1))} AND merged_into IS NOT NULL`;
  return s ? currentKey(`s${s.id}`) : key;
}

export async function storyDetail(asked: string) {
  const key = await currentKey(asked);
  const rows = await items(ofKeys([key]), false);
  if (!rows.length) throw new UserError("Nie ma takiej sprawy.");
  const [story] = await stories(rows, null);
  return {
    story,
    reports: rows.sort((a, b) => b.at.getTime() - a.at.getTime())
      .map((r) => ({ id: r.article_id, source: r.source_name, at: r.at, title: r.title, original: r.original_title ?? r.title, url: r.url, primary: r.tier === "T1" })),
  };
}

/** The owner says this report is about something else: it leaves the story and stays on its own. */
export async function separate(articleId: string): Promise<void> {
  await detachFromFact(articleId, "Rozdzielone przez właściciela", "wlasciciel");
}

export async function archive(q: string, from: string, to: string) {
  const cfg = await settings();
  const tz = String(cfg.timezone);
  const text = q.trim() ? `%${q.trim().replace(/[%_\\]/g, "\\$&")}%` : null;
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const rows = await items(sql`p.article_id IN (
    SELECT article_id FROM publications WHERE visibility = 'public' AND eligible
      AND (${text}::text IS NULL OR title ILIKE ${text} OR original_title ILIKE ${text} OR summary ILIKE ${text})
      AND (${day(from)}::date IS NULL OR (coalesce(published_at, discovered_at) AT TIME ZONE ${tz})::date >= ${day(from)}::date)
      AND (${day(to)}::date IS NULL OR (coalesce(published_at, discovered_at) AT TIME ZONE ${tz})::date <= ${day(to)}::date)
    ORDER BY coalesce(published_at, discovered_at) DESC LIMIT 100)`, false);
  return (await stories(rows, null)).sort((a, b) => b.at.getTime() - a.at.getTime());
}

export async function marked(kind: "follow" | "save"): Promise<Story[]> {
  const rows = await sql<{ key: string }[]>`
    SELECT coalesce('s' || p.story_id, 'a' || p.article_id) AS key FROM pr_marks m JOIN publications p ON p.article_id = m.key
    WHERE m.kind = ${kind} ORDER BY m.created_at DESC LIMIT 200`;
  if (!rows.length) return [];
  const list = await stories(await items(ofKeys(rows.map((r) => r.key)), false), null);
  return list.sort((a, b) => b.at.getTime() - a.at.getTime());
}

export async function mark(kind: string, key: string, on: boolean, label = ""): Promise<void> {
  if (!["follow", "save", "less_source", "less_topic"].includes(kind) || !key) throw new UserError("Nie da się tego zaznaczyć.");
  let pinned = [key];
  if (kind === "follow" || kind === "save") {
    const rows = await items(ofKeys([await currentKey(key)]), false);
    if (!rows.length) throw new UserError("Nie ma takiej sprawy.");
    // On: the report the card is told by. Off: whatever in this story carries the mark.
    pinned = on ? [lead(rows).article_id] : rows.map((r) => r.article_id);
  }
  if (on) await sql`INSERT INTO pr_marks (kind, key, label) VALUES (${kind}, ${pinned[0]!}, ${label.slice(0, 200)}) ON CONFLICT DO NOTHING`;
  else await sql`DELETE FROM pr_marks WHERE kind = ${kind} AND key = ANY(${pinned}::text[])`;
}

export const lessList = () => sql<{ kind: string; key: string; label: string }[]>`
  SELECT kind, key, label FROM pr_marks WHERE kind IN ('less_source', 'less_topic') ORDER BY created_at DESC`;
