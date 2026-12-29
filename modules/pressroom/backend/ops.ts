// The unattended days: what resets their count, the daily backup, and the settings the engine does not read.
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { collectionEnabled, config } from "@aihot/backend/config";
import { sql } from "@aihot/backend/db";
import { applyModels, activities } from "./models.ts";
import { dailyLimit, totals } from "./spend.ts";
import { collectionStatus } from "./news.ts";
import { settings } from "./settings.ts";
import { localDate, localHour } from "./time.ts";

export const BACKUP_DIR = process.env.PRESSROOM_BACKUP_DIR || "/backups";

async function state<T>(key: string): Promise<{ value: T; updated_at: Date } | null> {
  const [row] = await sql<{ value: T; updated_at: Date }[]>`SELECT value, updated_at FROM pr_state WHERE key = ${key}`;
  return row ?? null;
}

async function setState(key: string, value: unknown) {
  await sql`INSERT INTO pr_state (key, value) VALUES (${key}, ${sql.json(value as never)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

export async function event(kind: "naprawa" | "przerwa" | "restart" | "wdrozenie", note = "") {
  await sql`INSERT INTO pr_events (kind, note) VALUES (${kind}, ${note.slice(0, 500)})`;
}

/** Every few minutes: a longer gap in collection resets the count, once per gap. */
export async function watch(): Promise<void> {
  await applyModels();
  const cfg = await settings();
  await sql`UPDATE sources SET interval_minutes = ${Number(cfg.minIntervalMinutes)} WHERE interval_minutes < ${Number(cfg.minIntervalMinutes)}`;
  const beat = await state<{ gap: boolean }>("watch");
  const late = beat ? Date.now() - beat.updated_at.getTime() > Number(cfg.counterGapMinutes) * 60_000 : false;
  const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM sources WHERE enabled`;
  const gap = collectionEnabled() && n > 0 && (await collectionStatus(cfg)).stopped;
  if (late || (gap && beat && !beat.value.gap)) await event("przerwa", `Przerwa w zbieraniu dłuższa niż ${cfg.counterGapMinutes} min`);
  await setState("watch", { gap: !!gap });
}

/** A stop followed by a start, with neither a deploy nor a server reboot behind it, was someone's hand. */
export async function started(): Promise<void> {
  const last = await state<{ clean: boolean }>("stopped");
  const [deploy] = await sql`SELECT 1 FROM pr_events WHERE kind = 'wdrozenie' AND at > now() - interval '30 minutes'`;
  if (last?.value.clean && !deploy && os.uptime() > 15 * 60) await event("restart", "Program uruchomiony ponownie ręcznie");
  await setState("stopped", { clean: false });
}

export const stopped = () => setState("stopped", { clean: true });

export async function status() {
  const cfg = await settings();
  const tz = String(cfg.timezone);
  const collection = await collectionStatus(cfg);
  const [s] = await sql<{ total: number; working: number; broken: number; paused: number }[]>`
    SELECT count(*)::int AS total, count(*) FILTER (WHERE enabled AND health IN ('ok', 'unknown') AND fail_count = 0)::int AS working,
      count(*) FILTER (WHERE enabled AND (health IN ('degraded', 'failing') OR fail_count > 0))::int AS broken, count(*) FILTER (WHERE NOT enabled)::int AS paused FROM sources`;
  const [q] = await sql<{ waiting: number; backlog: number }[]>`
    SELECT count(*) FILTER (WHERE a.processing_state = 'new')::int AS waiting,
      count(*) FILTER (WHERE p.waiting_click AND NOT p.allowed AND NOT a.backfill)::int AS backlog
    FROM articles a LEFT JOIN pr_articles p ON p.article_id = a.id`;
  // Days count from the first answer of a model, and again from every reset.
  const [since] = await sql<{ at: Date | null }[]>`
    SELECT CASE WHEN m.at IS NOT NULL THEN greatest(m.at, (SELECT max(at) FROM pr_events WHERE kind IN ('naprawa', 'przerwa', 'restart'))) END AS at
    FROM (SELECT min(at) AS at FROM pr_spend WHERE basis IN ('dostawca', 'szacunek')) m`;
  const days = since!.at ? Math.floor((Date.now() - since!.at.getTime()) / 86_400_000) : 0;
  const events = await sql<{ at: Date; kind: string; note: string }[]>`SELECT at, kind, note FROM pr_events WHERE kind <> 'wdrozenie' ORDER BY at DESC LIMIT 10`;
  const used = await totals(tz);
  const backup = await state<{ day: string; ok: boolean; size: number }>("backup");
  const chosen = await activities();
  return {
    collectionOn: collectionEnabled(), collection, sources: s!, waiting: q!.waiting, backlog: q!.backlog,
    costToday: used.today, dayLimit: await dailyLimit(cfg), monthCost: used.month, monthLimit: Number(cfg.monthlyLimitPln),
    warnPercent: Number(cfg.warnPercent), hasModel: !!(chosen.ocena && chosen.pisanie && chosen.porzadkowanie),
    daysUnattended: days, countingSince: since!.at, events, backup: backup ? { ...backup.value, at: backup.updated_at } : null,
  };
}

export async function runBackupIfDue(now = new Date()): Promise<void> {
  const cfg = await settings();
  const tz = String(cfg.timezone);
  const day = localDate(tz, now);
  const last = await state<{ day: string; ok: boolean }>("backup");
  if (last?.value.day === day && last.value.ok) return;
  // The first backup is made at once, the later ones at the set hour.
  if (last && localHour(tz, now) < Number(cfg.backupHour)) return;
  await backup(day, Number(cfg.backupKeepDays));
}

export async function backup(day: string, keepDays: number): Promise<void> {
  mkdirSync(BACKUP_DIR, { recursive: true });
  const file = path.join(BACKUP_DIR, `pressroom-${day}.dump`);
  const url = new URL(config.databaseUrl);
  const password = decodeURIComponent(url.password);
  url.password = "";
  const ok = await new Promise<boolean>((resolve) => {
    const child = spawn("pg_dump", ["-Fc", "-f", `${file}.part`, url.href], { env: { ...process.env, PGPASSWORD: password }, stdio: ["ignore", "ignore", "inherit"] });
    child.on("error", () => resolve(false));
    child.on("exit", (code) => resolve(code === 0));
  });
  if (ok) renameSync(`${file}.part`, file);
  else rmSync(`${file}.part`, { force: true });
  await setState("backup", { day, ok, size: ok ? statSync(file).size : 0 });
  if (!ok) return;
  for (const name of readdirSync(BACKUP_DIR).filter((f) => /^pressroom-[\d-]+\.dump$/.test(f))) {
    const full = path.join(BACKUP_DIR, name);
    if (Date.now() - statSync(full).mtimeMs > keepDays * 86_400_000) rmSync(full);
  }
}

/** The owner's click: the backlog past the freshness period is processed after all. */
export async function allowBacklog(): Promise<number> {
  const rows = await sql<{ id: string }[]>`
    UPDATE pr_articles p SET waiting_click = false, allowed = true FROM articles a
    WHERE a.id = p.article_id AND p.waiting_click AND NOT p.allowed AND NOT a.backfill RETURNING a.id`;
  if (!rows.length) return 0;
  // A new attempt tag: the free placeholder analysis is followed by a real one.
  await sql`UPDATE articles SET processing_state = 'new', processing_attempts = 0, processing_retry_at = NULL,
    processing_queued_at = NULL, processing_attempt_tag = ${`zalegle-${Date.now()}`} WHERE id = ANY(${rows.map((r) => r.id)}::text[])`;
  return rows.length;
}
