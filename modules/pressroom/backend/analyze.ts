// Our replacement of the engine's analysis: general scale, Polish title and two sentences, facts for grouping.
// It writes the same `analyses` row the engine's publication and grouping read.
import { z } from "zod";
import { sql } from "@aihot/backend/db";
import { loadAnalyzeInput, type AnalyzeInputArticle } from "@aihot/backend/editorial/input";
import { waitsForPage } from "@aihot/backend/editorial/analyze";
import { syncArticleEventCopyTx } from "@aihot/backend/events/copy";
import { chatJson, MODELS } from "@aihot/backend/providers/llm";
import { BudgetExceededError, completeReceipt } from "@aihot/backend/providers/receipts";
import type { Activity } from "../shared/settings.ts";
import { applyModels } from "./models.ts";
import { inventedNumbers } from "./numbers.ts";
import { prompt, type PromptName } from "./prompts.ts";
import { settings, type Settings } from "./settings.ts";

const Score = z.object({ ocena: z.coerce.number().min(0).max(100), reklama: z.coerce.boolean().catch(false) });
const Writing = z.object({ tytul: z.string().min(3).max(300), zdania: z.array(z.string().min(3)).min(1).max(4), temat: z.string().catch("Inne") });
const TitleOnly = z.object({ tytul: z.string().min(3).max(300), temat: z.string().catch("Inne") });
const Structure = z.object({
  zakres: z.enum(["single", "composite", "unknown"]).catch("unknown"),
  fakt: z.object({
    title: z.string(), subject: z.string().nullable().catch(null), action: z.string().nullable().catch(null),
    object: z.string().nullable().catch(null), occurredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().catch(null),
  }).nullable().catch(null),
  podmioty: z.array(z.string()).max(12).catch([]),
});

export const HEADLINE_NOTE = "Znany jest tylko nagłówek.";
export const OLD_NOTE = "Starszy wpis, nieopracowany.";
export const BLOCKED_NOTE = "Streszczenie wstrzymane: zawierało liczby, których nie ma w źródle.";

const topicsOf = (cfg: Settings) => String(cfg.topics).split(",").map((t) => t.trim()).filter(Boolean);

function sourceText(a: AnalyzeInputArticle): string {
  return [a.title, a.bodyText ?? a.excerpt ?? "", a.xPost?.text ?? "", a.xPost?.quoted?.text ?? ""].join("\n");
}

export function headlineOnly(a: AnalyzeInputArticle, cfg: Settings): boolean {
  if (a.xPost) return false;
  const rest = (a.bodyText ?? a.excerpt ?? "").replace(a.title, "").replace(/\s+/g, " ").trim();
  // A Chinese sentence says as much in a third of the characters.
  return rest.length < Number(/\p{Script=Han}/u.test(rest) ? cfg.headlineMinCharsZh : cfg.headlineMinChars);
}

export function shorten(body: string, cfg: Settings): string {
  const max = Number(cfg.inputChars);
  const tail = Math.min(Number(cfg.inputTailChars), max);
  return body.length > max ? `${body.slice(0, max - tail)}\n[…]\n${tail ? body.slice(-tail) : ""}` : body;
}

function material(a: AnalyzeInputArticle, cfg: Settings): string {
  const lines = [`Źródło: ${a.source.name}${a.source.tier === "T1" ? " (źródło pierwotne)" : ""}`];
  if (a.publishedAt) lines.push(`Opublikowano: ${a.publishedAt.toISOString().slice(0, 16)}Z`);
  lines.push("<material>", `Nagłówek: ${a.title}`);
  const body = a.xPost ? String(a.xPost.text ?? "") : (a.bodyText ?? a.excerpt ?? "");
  lines.push(headlineOnly(a, cfg) ? "(znany jest tylko nagłówek)" : `Treść:\n${shorten(body, cfg)}`);
  lines.push("</material>");
  return lines.join("\n");
}

/** Without a model the item waits, and nothing is counted against it. */
function need(activity: Activity): string {
  const key = `pr_${activity}`;
  if (!MODELS[key]) throw new BudgetExceededError("pressroom", "brak modelu", 600);
  return key;
}

interface Call<S extends z.ZodType> {
  activity: Activity;
  purpose: string;
  name: PromptName;
  schema: S;
  user: string;
  /** Which pair of settings (temp_*, len_*) the call uses. */
  limits: "ocena" | "pisanie" | "tytul" | "porzadkowanie";
  tag?: string;
}

async function ask<S extends z.ZodType>(a: AnalyzeInputArticle, cfg: Settings, receipts: number[], versions: string[], call: Call<S>) {
  const p = await prompt(call.name);
  const version = `${call.name}@${p.version}`;
  const res = await chatJson({
    model: need(call.activity),
    purpose: call.purpose,
    subject: `article:${a.id}@${a.revision}`,
    promptVersion: version,
    system: p.text.replaceAll("{jezyk}", String(cfg.language)).replaceAll("{tematy}", topicsOf(cfg).join(", ")),
    user: call.user,
    schema: call.schema,
    temperature: Number(cfg[`temp_${call.limits}`]),
    maxTokens: Number(cfg[`len_${call.limits}`]),
    attemptTag: call.tag,
  });
  receipts.push(res.receiptId);
  versions.push(version);
  return res.data as z.infer<S>;
}

interface Written {
  title: string;
  summary: string;
  topic: string | null;
  score: number | null;
  ad: boolean;
  fact: Record<string, unknown> | null;
  scope: string;
  subjects: string[];
  blocked: string | null;
  headline: boolean;
}

async function store(a: AnalyzeInputArticle, w: Written, meta: { model: string; version: string; receipts: number[]; origin?: boolean }) {
  const output = { relevance: "pass", scope: w.scope, fact: w.fact, topic: w.topic, pr: { ad: w.ad, headlineOnly: w.headline, blocked: w.blocked } };
  return sql.begin(async (tx) => {
    const [current] = await tx<{ revision: number }[]>`SELECT revision FROM articles WHERE id = ${a.id} FOR UPDATE`;
    for (const id of meta.receipts) await completeReceipt(tx, id);
    if (!current || current.revision !== a.revision) return { stale: true, output };
    await tx`
      INSERT INTO analyses (article_id, input_revision, origin, model, prompt_version, receipt_ids, relevance, category, tags, subjects, title_zh, summary_zh, reason_zh, score, selected, output)
      VALUES (${a.id}, ${a.revision}, 'model', ${meta.model}, ${meta.version}, ${meta.receipts}, 'pass', NULL, ${[]}, ${w.subjects}, ${w.title}, ${w.summary}, NULL, ${w.score}, false, ${tx.json(output as never)})`;
    await tx`UPDATE articles SET processing_state = 'analyzed', processing_error = NULL WHERE id = ${a.id}`;
    // The weight of the source is kept as it was: a later change works on new reports only.
    await tx`INSERT INTO pr_articles (article_id, headline_only, blocked_reason, tier) VALUES (${a.id}, ${w.headline}, ${w.blocked}, ${a.source.tier})
      ON CONFLICT (article_id) DO UPDATE SET headline_only = EXCLUDED.headline_only, blocked_reason = EXCLUDED.blocked_reason,
        tier = coalesce(pr_articles.tier, EXCLUDED.tier)`;
    await syncArticleEventCopyTx(tx, a.id);
    return { stale: false, output };
  });
}

export async function analyze(articleId: string, opts: { attemptTag?: string } = {}) {
  const a = await loadAnalyzeInput(articleId);
  if (!a) return null;
  // A page that gave nothing is not waited for again: the item is judged on its headline.
  if (a.bodyStatus === "pending" && waitsForPage(a)) return { needsBody: true, output: null };
  await applyModels();
  const cfg = await settings();
  // A report without a date is still news; its time on screen is the time it was fetched. First imports stay archive.
  await sql`UPDATE articles SET backfill = false, backfill_reason = NULL, timeline_at = discovered_at
    WHERE id = ${articleId} AND published_at IS NULL AND backfill_reason = 'unknown-publication-time'`;
  // What appeared while its source was paused is archive, not news.
  await sql`UPDATE articles x SET backfill = true FROM pr_source_meta m
    WHERE x.id = ${articleId} AND m.source_id = x.source_id AND x.published_at < m.resumed_at`;
  const [row] = await sql<{ backfill: boolean; at: Date; allowed: boolean | null }[]>`
    SELECT x.backfill, coalesce(x.published_at, x.discovered_at) AS at, p.allowed FROM articles x LEFT JOIN pr_articles p ON p.article_id = x.id WHERE x.id = ${articleId}`;
  const headline = headlineOnly(a, cfg);
  // Archive imports and a backlog past the freshness period cost nothing until the owner asks.
  const old = row!.backfill || Date.now() - row!.at.getTime() > Number(cfg.freshnessHours) * 3600_000;
  if (old && !row!.allowed) {
    await sql`INSERT INTO pr_articles (article_id, waiting_click) VALUES (${articleId}, true)
      ON CONFLICT (article_id) DO UPDATE SET waiting_click = true`;
    return store(a, { title: a.title, summary: OLD_NOTE, topic: null, score: null, ad: false, fact: null, scope: "unknown", subjects: [], blocked: null, headline }, { model: "-", version: "-", receipts: [] });
  }

  const receipts: number[] = [];
  const versions: string[] = [];
  const text = material(a, cfg);
  const scoreCall = { activity: "ocena" as const, purpose: "pr_ocena", name: "ocena" as const, schema: Score, user: text, limits: "ocena" as const };
  const first = await ask(a, cfg, receipts, versions, { ...scoreCall, tag: opts.attemptTag });
  let score = first.ocena;
  if (cfg.secondVote && Math.abs(score - Number(cfg.scoreThreshold)) <= Number(cfg.secondVoteBand)) {
    const second = await ask(a, cfg, receipts, versions, { ...scoreCall, tag: `${opts.attemptTag ?? ""}drugi` });
    score = Math.round((score + second.ocena) / 2);
  }

  const source = sourceText(a);
  const wantsSummary = cfg.writingMode !== "wazne" || score >= Number(cfg.scoreThreshold);
  const write = async (user: string, tag?: string) => {
    if (!wantsSummary) {
      const t = await ask(a, cfg, receipts, versions, { activity: "pisanie", purpose: "pr_pisanie", name: "pisanie", schema: TitleOnly, user: `${user}\n\nTym razem wystarczą pola "tytul" i "temat".`, limits: "tytul", tag });
      return { title: t.tytul, sentences: [] as string[], topic: t.temat };
    }
    const w = await ask(a, cfg, receipts, versions, { activity: "pisanie", purpose: "pr_pisanie", name: "pisanie", schema: Writing, user, limits: "pisanie", tag });
    return { title: w.tytul, sentences: w.zdania.slice(0, 2), topic: w.temat };
  };
  let written = await write(text, opts.attemptTag);
  let invented = inventedNumbers([written.title, ...written.sentences].join(" "), source);
  for (let repair = 1; invented.length && repair <= Number(cfg.numberRepairs); repair++) {
    written = await write(`${text}\n\nPoprzednia odpowiedź podała liczby, których w materiale nie ma: ${invented.join(", ")}. Napisz jeszcze raz bez nich.`, `${opts.attemptTag ?? ""}naprawa${repair > 1 ? repair : ""}`);
    invented = inventedNumbers([written.title, ...written.sentences].join(" "), source);
  }
  const blocked = invented.length ? `liczby spoza źródła: ${invented.join(", ")}` : null;

  const s = await ask(a, cfg, receipts, versions, { activity: "porzadkowanie", purpose: "structure_article", name: "porzadkowanie", schema: Structure, user: text, limits: "porzadkowanie", tag: opts.attemptTag });
  const topic = topicsOf(cfg).find((t) => t.toLowerCase() === written.topic.trim().toLowerCase()) ?? "Inne";
  let summary = written.sentences.join(" ");
  if (headline) summary = summary ? `${summary} ${HEADLINE_NOTE}` : HEADLINE_NOTE;
  if (!summary) summary = "Bez streszczenia: sprawa poniżej progu oceny.";
  return store(a, {
    title: blocked ? a.title : written.title,
    summary: blocked ? BLOCKED_NOTE : summary,
    topic, score: Math.round(score), ad: first.reklama,
    fact: s.zakres === "single" ? s.fakt : null, scope: s.zakres, subjects: s.podmioty.slice(0, 5), blocked, headline,
  }, { model: MODELS.pr_pisanie!.model, version: versions.join("+"), receipts });
}
