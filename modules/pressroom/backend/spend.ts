// The spending limit. Every paid request reserves its estimated cost before it is sent, under one lock, so
// parallel calls, retries and restarts cannot pass the limit together.
import { sql, type Db } from "@aihot/backend/db";
import type { PaidInfo, PaidResult } from "@aihot/backend/modules";
import { BudgetExceededError } from "@aihot/backend/providers/receipts";
import { ACTIVITIES, type Activity } from "../shared/settings.ts";
import { providerOfService } from "./models.ts";
import { settings, UserError, type Settings } from "./settings.ts";
import { localDate } from "./time.ts";

export function activityOf(purpose: string): Activity {
  if (purpose === "pr_ocena") return "ocena";
  if (purpose === "structure_article") return "porzadkowanie";
  if (purpose === "embedding") return "podobienstwo";
  if (/^(group|signal|selection_value|independent_echo|story_digest)/.test(purpose)) return "laczenie";
  return "pisanie";
}

/** Characters per token when reserving: the worst case (Chinese), so a bill cannot pass the reservation. */
const CHARS_PER_TOKEN = 1;

async function price(db: Db, service: string, model: string | null | undefined) {
  const [row] = await db<{ input_usd: number; output_usd: number }[]>`
    SELECT input_usd, output_usd FROM pr_prices WHERE provider_id = ${providerOfService(service)} AND model = ${model ?? ""}`;
  return row ?? null;
}

export async function totals(timezone: string, db: Db = sql) {
  const today = localDate(timezone);
  const [row] = await db<{ today: number; yesterday: number; month: number }[]>`
    WITH s AS (SELECT (at AT TIME ZONE ${timezone})::date AS day, coalesce(actual_pln, reserved_pln) AS pln FROM pr_spend WHERE at > now() - interval '33 days')
    SELECT coalesce(sum(pln) FILTER (WHERE day = ${today}::date), 0) AS today,
           coalesce(sum(pln) FILTER (WHERE day = ${today}::date - 1), 0) AS yesterday,
           coalesce(sum(pln) FILTER (WHERE to_char(day, 'YYYY-MM') = ${today.slice(0, 7)}), 0) AS month
    FROM s`;
  return { today: Number(row!.today), yesterday: Number(row!.yesterday), month: Number(row!.month) };
}

export async function dailyLimit(cfg: Settings, db: Db = sql): Promise<number> {
  const [row] = await db<{ limit_pln: number }[]>`SELECT limit_pln FROM pr_limit_override WHERE day = ${localDate(String(cfg.timezone))}::date`;
  return row ? Number(row.limit_pln) : Number(cfg.dailyLimitPln);
}

export async function reserve(tx: Db, attemptId: number, req: PaidInfo): Promise<void> {
  await tx`SELECT pg_advisory_xact_lock(hashtext('pressroom-spend'))`;
  const cfg = await settings(tx);
  const p = await price(tx, req.service, req.model);
  if (!p) throw new BudgetExceededError(req.service, "brak ceny", 3600);
  const input = Math.ceil((req.estimate?.inputChars ?? 8000) / CHARS_PER_TOKEN);
  const output = req.estimate?.maxTokens ?? 1500;
  const pln = ((input * p.input_usd + output * p.output_usd) / 1_000_000) * Number(cfg.usdPln);
  const used = await totals(String(cfg.timezone), tx);
  if (used.today + pln > await dailyLimit(cfg, tx)) throw new BudgetExceededError(req.service, "limit dzienny", 1800);
  if (used.month + pln > Number(cfg.monthlyLimitPln)) throw new BudgetExceededError(req.service, "limit miesieczny", 3600);
  await tx`INSERT INTO pr_spend (attempt_id, activity, service, model, reserved_pln) VALUES (${attemptId}, ${activityOf(req.purpose)}, ${req.service}, ${req.model ?? null}, ${pln})`;
}

export async function settle(tx: Db, attemptId: number, result: PaidResult): Promise<void> {
  // An unknown outcome may have been billed: the reservation stays.
  if (result.unknown) return;
  if (result.rejected) {
    await tx`UPDATE pr_spend SET actual_pln = 0, basis = 'odmowa' WHERE attempt_id = ${attemptId}`;
    return;
  }
  const [row] = await tx<{ service: string; model: string | null }[]>`SELECT service, model FROM pr_spend WHERE attempt_id = ${attemptId}`;
  if (!row) return;
  const cfg = await settings(tx);
  if (result.costUsd != null) {
    await tx`UPDATE pr_spend SET actual_pln = ${result.costUsd * Number(cfg.usdPln)}, basis = 'dostawca' WHERE attempt_id = ${attemptId}`;
    return;
  }
  const p = await price(tx, row.service, row.model);
  const usage = result.usage as { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null | undefined;
  const input = Number(usage?.prompt_tokens ?? usage?.total_tokens ?? NaN);
  if (!p || !Number.isFinite(input)) {
    await tx`UPDATE pr_spend SET actual_pln = reserved_pln, basis = 'szacunek' WHERE attempt_id = ${attemptId}`;
    return;
  }
  const pln = ((input * p.input_usd + Number(usage?.completion_tokens ?? 0) * p.output_usd) / 1_000_000) * Number(cfg.usdPln);
  await tx`UPDATE pr_spend SET actual_pln = ${pln}, basis = 'szacunek' WHERE attempt_id = ${attemptId}`;
}

export async function raiseToday(limit: unknown): Promise<void> {
  const n = Number(String(limit).replace(",", "."));
  if (!(n > 0 && n <= 10000)) throw new UserError("Wpisz nowy limit na dziś w złotych.");
  const cfg = await settings();
  const day = localDate(String(cfg.timezone));
  await sql`INSERT INTO pr_limit_override (day, limit_pln) VALUES (${day}::date, ${n}) ON CONFLICT (day) DO UPDATE SET limit_pln = EXCLUDED.limit_pln`;
}

export async function costReport() {
  const cfg = await settings();
  const tz = String(cfg.timezone);
  const used = await totals(tz);
  const day = localDate(tz);
  const rows = await sql<{ activity: Activity; today: number; yesterday: number; month: number; estimated: number }[]>`
    WITH s AS (SELECT activity, basis, (at AT TIME ZONE ${tz})::date AS day, coalesce(actual_pln, reserved_pln) AS pln FROM pr_spend WHERE at > now() - interval '33 days')
    SELECT activity,
           coalesce(sum(pln) FILTER (WHERE day = ${day}::date), 0) AS today,
           coalesce(sum(pln) FILTER (WHERE day = ${day}::date - 1), 0) AS yesterday,
           coalesce(sum(pln) FILTER (WHERE to_char(day, 'YYYY-MM') = ${day.slice(0, 7)}), 0) AS month,
           count(*) FILTER (WHERE basis IN ('szacunek', 'rezerwacja') AND to_char(day, 'YYYY-MM') = ${day.slice(0, 7)}) AS estimated
    FROM s GROUP BY activity`;
  return {
    ...used,
    dayLimit: await dailyLimit(cfg),
    monthLimit: Number(cfg.monthlyLimitPln),
    estimated: rows.some((r) => Number(r.estimated) > 0),
    activities: ACTIVITIES.map((a) => {
      const r = rows.find((x) => x.activity === a.key);
      return { key: a.key, label: a.label, today: Number(r?.today ?? 0), yesterday: Number(r?.yesterday ?? 0), month: Number(r?.month ?? 0) };
    }),
  };
}
