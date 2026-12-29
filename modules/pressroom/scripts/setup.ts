// Creates the module's tables. Run after the engine's migrations, by the setup service.
import { readFileSync } from "node:fs";
import path from "node:path";
import { closeDb, sql } from "@aihot/backend/db";

export async function setupSchema(): Promise<void> {
  const text = readFileSync(path.join(import.meta.dirname, "../backend/schema.sql"), "utf8");
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext('pressroom-schema'))`;
    await tx.unsafe(text);
  });
}

if (import.meta.main) {
  try { await setupSchema(); console.log("pressroom schema ready"); }
  finally { await closeDb(); }
}
