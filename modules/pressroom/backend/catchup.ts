// After a longer absence: one summary of the whole period, written once, within the spending limit.
import { z } from "zod";
import { sql } from "@aihot/backend/db";
import { chatJson, MODELS } from "@aihot/backend/providers/llm";
import { completeReceipt } from "@aihot/backend/providers/receipts";
import { applyModels } from "./models.ts";
import { since, split } from "./news.ts";
import { inventedNumbers } from "./numbers.ts";
import { prompt } from "./prompts.ts";
import { settings } from "./settings.ts";

export interface CatchupItem {
  text: string;
  key: string;
}

const Answer = z.object({ zdania: z.array(z.object({ tekst: z.string(), nr: z.coerce.number().int() })).min(1).max(40) });

export async function writeCatchup(from: Date, to = new Date()): Promise<void> {
  const cfg = await settings();
  const claimed = await sql`INSERT INTO pr_catchups (from_at, to_at, items, written) VALUES (${from}, ${to}, '[]', false)
    ON CONFLICT (from_at) DO UPDATE SET created_at = now() WHERE NOT pr_catchups.done AND pr_catchups.created_at < now() - interval '5 minutes'
    RETURNING from_at`;
  if (!claimed.length) return;
  const all = await since(from, to);
  const top = split(all, { ...cfg, shortListSize: Number(cfg.catchupItems), singleSourceSlots: Number(cfg.catchupSingleSlots) }).short;
  // Without a model or money: the most important matters as they are.
  let list: CatchupItem[] = top.map((s) => ({ text: s.title, key: s.key }));
  let written = false;
  try {
    await applyModels();
    if (top.length && MODELS.pr_pisanie) {
      const p = await prompt("podsumowanie");
      const user = top.map((s, i) => `${i + 1}. ${s.title} — ${s.summary}`).join("\n");
      const res = await chatJson({
        model: "pr_pisanie", purpose: "pr_podsumowanie", subject: `catchup:${from.toISOString()}`, promptVersion: `podsumowanie@${p.version}`,
        system: p.text.replaceAll("{jezyk}", String(cfg.language)), user, schema: Answer, temperature: Number(cfg.temp_podsumowanie), maxTokens: Number(cfg.len_podsumowanie), timeoutMs: Number(cfg.catchupSeconds) * 1000,
      });
      const sentences = res.data.zdania.filter((z) => top[z.nr - 1] && !inventedNumbers(z.tekst, user.replace(/^\d+\. /gm, "")).length);
      if (sentences.length) {
        list = sentences.map((z) => ({ text: z.tekst, key: top[z.nr - 1]!.key }));
        written = true;
      }
      await completeReceipt(sql, res.receiptId);
    }
  } catch (error) {
    console.error(JSON.stringify({ level: "warn", msg: "summary after absence not written", err: String(error).slice(0, 300) }));
  }
  await sql`UPDATE pr_catchups SET items = ${sql.json(list as never)}, written = ${written}, done = true, created_at = now() WHERE from_at = ${from}`;
}

export async function catchupFor(boundary: Date) {
  const [row] = await sql<{ from_at: Date; to_at: Date; items: CatchupItem[]; written: boolean; done: boolean; created_at: Date }[]>`
    SELECT * FROM pr_catchups WHERE from_at = ${boundary}`;
  return row ?? null;
}
