// Creates the module's tables. Run after the engine's migrations, by the setup service.
import { readFileSync } from "node:fs";
import path from "node:path";
import { closeDb, sql } from "@aihot/backend/db";

export async function setupSchema(): Promise<void> {
  const text = readFileSync(path.join(import.meta.dirname, "../backend/schema.sql"), "utf8");
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext('pressroom-schema'))`;
    await tx.unsafe(text);
    // Reports an earlier version left out go through the analysis again (nothing to do on a new database):
    // ones without a date kept as archive, and ones known by their headline only that ended as failed.
    await tx`UPDATE articles SET processing_state = 'new', processing_attempts = 0, processing_error = NULL, processing_retry_at = NULL, processing_queued_at = NULL
      WHERE (published_at IS NULL AND backfill_reason = 'unknown-publication-time' AND processing_state = 'analyzed')
         OR (processing_state = 'failed' AND processing_error LIKE 'extract:%')`;
    // Reports analysed before the weight was kept: the one their source has now.
    await tx`UPDATE pr_articles p SET tier = s.tier FROM articles a JOIN sources s ON s.id = a.source_id WHERE a.id = p.article_id AND p.tier IS NULL`;
    // A price of zero that a provider listed for a model it does not know is no price.
    await tx`DELETE FROM pr_prices WHERE source = 'dostawca' AND (input_usd <= 0 OR output_usd <= 0)`;
  });
}

if (import.meta.main) {
  try { await setupSchema(); console.log("pressroom schema ready"); }
  finally { await closeDb(); }
}
