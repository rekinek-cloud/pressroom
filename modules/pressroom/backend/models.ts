// Model providers, the model of each activity and prices — and how they reach the engine without a restart.
import { sql } from "@aihot/backend/db";
import { MODELS } from "@aihot/backend/providers/llm";
import { reloadEmbeddingConfig } from "@aihot/backend/providers/embeddings";
import { setDefaultUtcOffset } from "@aihot/backend/sources/dates";
import { ACTIVITIES, type Activity } from "../shared/settings.ts";
import { decrypt, encrypt } from "./secrets.ts";
import { settings, UserError } from "./settings.ts";
import { applyTuning } from "./tuning.ts";

export interface Provider {
  id: number;
  name: string;
  base_url: string;
  key_enc: string | null;
  last4: string | null;
  status: string;
  checked_at: Date | null;
  models: string[];
  rev: number;
}

/** The receipts' name of a provider; a replaced key is a new one, so an earlier refusal does not hold it. */
export const serviceName = (p: { id: number; rev: number }) => `pr${p.id}r${p.rev}`;
export const providerOfService = (service: string) => Number(/^pr(\d+)r\d+$/.exec(service)?.[1] ?? 0);

export async function providers(): Promise<Provider[]> {
  return sql<Provider[]>`SELECT id, name, base_url, key_enc, last4, status, checked_at, models, rev FROM pr_providers WHERE NOT deleted ORDER BY id`;
}

export async function activities(): Promise<Partial<Record<Activity, { providerId: number; model: string }>>> {
  const rows = await sql<{ activity: Activity; provider_id: number; model: string }[]>`
    SELECT a.activity, a.provider_id, a.model FROM pr_activities a JOIN pr_providers p ON p.id = a.provider_id AND NOT p.deleted`;
  return Object.fromEntries(rows.map((r) => [r.activity, { providerId: r.provider_id, model: r.model }]));
}

export async function prices() {
  return sql<{ provider_id: number; model: string; input_usd: number; output_usd: number; source: string }[]>`SELECT * FROM pr_prices`;
}

const ENGINE_ENV: Partial<Record<Activity, string[]>> = {
  laczenie: ["GROUP_MODEL", "DIGEST_MODEL"],
  porzadkowanie: ["STRUCTURE_MODEL"],
  pisanie: ["SUMMARIZE_MODEL", "UNDERSTAND_MODEL", "WORDING_MODEL", "TRANSLATE_MODEL"],
  ocena: ["SCORE_MODEL", "PREFILTER_MODEL"],
};

/** Fills the engine's model registry from the database. Cheap; run on every change and every few seconds. */
export async function applyModels(): Promise<void> {
  const [list, chosen, cfg] = await Promise.all([providers(), activities(), settings()]);
  setDefaultUtcOffset(String(cfg.sourceUtcOffset));
  applyTuning(cfg);
  for (const { key } of ACTIVITIES) {
    const pick = chosen[key];
    const p = pick && list.find((x) => x.id === pick.providerId);
    const upper = key.toUpperCase();
    const urlEnv = `PR_${upper}_URL`;
    const keyEnv = `PR_${upper}_KEY`;
    if (!pick || !p?.key_enc) {
      delete MODELS[`pr_${key}`];
      delete process.env[urlEnv];
      delete process.env[keyEnv];
      for (const env of ENGINE_ENV[key] ?? []) delete process.env[env];
      if (key === "podobienstwo") {
        delete process.env.EMBEDDING_API_KEY;
        reloadEmbeddingConfig();
      }
      continue;
    }
    if (key === "podobienstwo") {
      process.env.EMBEDDING_API_KEY = decrypt(p.key_enc);
      process.env.EMBEDDING_BASE_URL = p.base_url;
      process.env.EMBEDDING_MODEL = pick.model;
      process.env.EMBEDDING_DIMS = "0";
      reloadEmbeddingConfig(serviceName(p));
      continue;
    }
    process.env[urlEnv] = p.base_url;
    process.env[keyEnv] = decrypt(p.key_enc);
    MODELS[`pr_${key}`] = { key: `pr_${key}`, service: serviceName(p), model: pick.model, baseUrlEnv: urlEnv, apiKeyEnv: keyEnv, jsonMode: true };
    for (const env of ENGINE_ENV[key] ?? []) process.env[env] = `pr_${key}`;
  }
}

/** Waiting items are retried at once after a change that may unblock them (a key, a model, a price, a limit). */
export async function wakeWaiting(): Promise<void> {
  await sql`UPDATE articles SET processing_retry_at = NULL, processing_error = NULL WHERE processing_state = 'new' AND processing_retry_at IS NOT NULL`;
}

function cleanUrl(value: string): string {
  const url = value.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s]+$/.test(url)) throw new UserError("Adres musi zaczynać się od http:// albo https://.");
  return url;
}

export async function addProvider(input: { name: string; baseUrl: string; key: string }): Promise<number> {
  const name = input.name.trim();
  const key = input.key.trim();
  if (!name) throw new UserError("Wpisz nazwę dostawcy.");
  if (key.length < 4) throw new UserError("Wpisz klucz.");
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO pr_providers (name, base_url, key_enc, last4) VALUES (${name}, ${cleanUrl(input.baseUrl)}, ${encrypt(key)}, ${key.slice(-4)}) RETURNING id`;
  return row!.id;
}

export async function updateProvider(id: number, input: { name?: string; baseUrl?: string; key?: string }): Promise<void> {
  const [p] = await sql<Provider[]>`SELECT * FROM pr_providers WHERE id = ${id} AND NOT deleted`;
  if (!p) throw new UserError("Nie ma takiego dostawcy.");
  const key = input.key?.trim();
  // A stored key never goes to an address it was not given for.
  if (p.key_enc && input.baseUrl && cleanUrl(input.baseUrl) !== p.base_url && !key) throw new UserError("Zmiana adresu wymaga ponownego wpisania klucza.");
  await sql`UPDATE pr_providers SET name = ${input.name?.trim() || p.name}, base_url = ${input.baseUrl ? cleanUrl(input.baseUrl) : p.base_url},
    key_enc = ${key ? encrypt(key) : p.key_enc}, last4 = ${key ? key.slice(-4) : p.last4}, rev = rev + 1, status = 'niesprawdzony' WHERE id = ${id}`;
  await applyModels();
  await wakeWaiting();
}

export async function deleteProvider(id: number): Promise<void> {
  await sql`UPDATE pr_providers SET deleted = true, key_enc = NULL, last4 = NULL WHERE id = ${id}`;
  await sql`DELETE FROM pr_activities WHERE provider_id = ${id}`;
  await applyModels();
}

export type CheckResult = { status: "dziala" | "zly-klucz" | "brak-srodkow" | "nie-odpowiada" | "bez-listy"; message: string; models: string[] };

const MESSAGES: Record<CheckResult["status"], string> = {
  dziala: "Działa.",
  "zly-klucz": "Zły klucz — dostawca go nie przyjmuje.",
  "brak-srodkow": "Brak środków na koncie u dostawcy.",
  "nie-odpowiada": "Adres nie odpowiada. Sprawdź, czy jest dobrze wpisany.",
  "bez-listy": "Adres odpowiada, ale nie podaje listy modeli. Wpisz nazwę modelu ręcznie.",
};

interface Listed {
  id: string;
  input?: number;
  output?: number;
}

/** A price per token as providers give it, turned into USD per million. */
const perMillion = (v: unknown) => (v === undefined || v === null || !Number.isFinite(Number(v)) || Number(v) <= 0 ? undefined : Number(v) * 1_000_000);

async function listModels(base: string, key: string): Promise<{ status: CheckResult["status"]; models: Listed[] }> {
  const get = (path: string) => fetch(`${base}${path}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
  let res: Response;
  try { res = await get("/models"); }
  catch { return { status: "nie-odpowiada", models: [] }; }
  const body = await res.text();
  if (res.status === 401 || res.status === 403) return { status: "zly-klucz", models: [] };
  if (res.status === 402 || (res.status === 429 && /balance|quota|credit|funds/i.test(body))) return { status: "brak-srodkow", models: [] };
  if (res.status === 404 || res.status === 405) return { status: "bez-listy", models: [] };
  if (!res.ok) return { status: "nie-odpowiada", models: [] };
  let data: any;
  try { data = JSON.parse(body); }
  catch { return { status: "nie-odpowiada", models: [] }; }
  const models: Listed[] = (Array.isArray(data?.data) ? data.data : []).filter((m: any) => typeof m?.id === "string")
    .map((m: any) => ({ id: m.id, input: perMillion(m.pricing?.prompt), output: perMillion(m.pricing?.completion) }));
  // LiteLLM keeps its prices on a second address.
  try {
    const info = await get("/model/info");
    if (info.ok) {
      for (const row of ((await info.json()) as any).data ?? []) {
        const m = models.find((x) => x.id === row.model_name);
        if (!m) continue;
        m.input ??= perMillion(row.model_info?.input_cost_per_token);
        m.output ??= perMillion(row.model_info?.output_cost_per_token);
        // A model of likeness has no answer to pay for: its zero is a price, not a missing one.
        if (row.model_info?.mode === "embedding" && m.input !== undefined) m.output ??= 0;
      }
    }
  } catch { /* only prices */ }
  // OpenRouter answers /models without any key; its key address does not.
  if (/openrouter\.ai/.test(base)) {
    try {
      const own = await get("/key");
      if (own.status === 401) return { status: "zly-klucz", models: [] };
      const left = own.ok ? ((await own.json()) as any).data?.limit_remaining : null;
      if (typeof left === "number" && left <= 0) return { status: "brak-srodkow", models };
    } catch { /* the list already answered */ }
  }
  return { status: models.length ? "dziala" : "bez-listy", models };
}

export async function checkProvider(id: number): Promise<CheckResult> {
  const [p] = await sql<Provider[]>`SELECT * FROM pr_providers WHERE id = ${id} AND NOT deleted`;
  if (!p?.key_enc) throw new UserError("Nie ma takiego dostawcy.");
  const { status, models } = await listModels(p.base_url, decrypt(p.key_enc));
  const names = models.map((m) => m.id).sort();
  await sql`UPDATE pr_providers SET status = ${status}, checked_at = now(), models = ${sql.json(names)} WHERE id = ${id}`;
  for (const m of models) {
    if (m.input === undefined || m.output === undefined) continue;
    await sql`INSERT INTO pr_prices (provider_id, model, input_usd, output_usd, source) VALUES (${id}, ${m.id}, ${m.input}, ${m.output}, 'dostawca')
      ON CONFLICT (provider_id, model) DO UPDATE SET input_usd = EXCLUDED.input_usd, output_usd = EXCLUDED.output_usd WHERE pr_prices.source = 'dostawca'`;
  }
  if (status === "dziala") {
    // Access is back (funds, a corrected address): whatever waited because of a refusal goes now.
    await sql`DELETE FROM settings WHERE key LIKE ${`provider.stop.pr${id}r%`}`;
    await wakeWaiting();
  }
  return { status, message: MESSAGES[status], models: names };
}

export async function chooseModel(activity: string, providerId: number | null, model: string): Promise<void> {
  if (!ACTIVITIES.some((a) => a.key === activity)) throw new UserError("Nie ma takiej czynności.");
  if (!providerId || !model.trim()) await sql`DELETE FROM pr_activities WHERE activity = ${activity}`;
  else {
    await sql`INSERT INTO pr_activities (activity, provider_id, model) VALUES (${activity}, ${providerId}, ${model.trim()})
      ON CONFLICT (activity) DO UPDATE SET provider_id = EXCLUDED.provider_id, model = EXCLUDED.model`;
  }
  await applyModels();
  await wakeWaiting();
}

export async function savePrice(providerId: number, model: string, input: unknown, output: unknown): Promise<void> {
  const num = (v: unknown) => Number(String(v ?? "").replace(",", "."));
  const i = num(input);
  const o = num(output);
  if (String(input ?? "") === "" || String(output ?? "") === "" || !(i >= 0) || !(o >= 0)) throw new UserError("Podaj obie ceny w dolarach za milion słów-jednostek (tokenów).");
  await sql`INSERT INTO pr_prices (provider_id, model, input_usd, output_usd, source) VALUES (${providerId}, ${model}, ${i}, ${o}, 'reczna')
    ON CONFLICT (provider_id, model) DO UPDATE SET input_usd = EXCLUDED.input_usd, output_usd = EXCLUDED.output_usd, source = 'reczna'`;
  await wakeWaiting();
}

/** The models screen in one step: a provider (known or new), one model for texts and one for likeness of content. */
export async function saveSimple(input: { providerId?: number | null; name?: string; baseUrl?: string; key?: string; textModel?: string; embedModel?: string }): Promise<CheckResult & { id: number }> {
  const id = input.providerId || await addProvider({ name: input.name ?? "", baseUrl: input.baseUrl ?? "", key: input.key ?? "" });
  // The list and the prices first, so the chosen models have a price at once.
  await checkProvider(id);
  const text = input.textModel?.trim();
  const embed = input.embedModel?.trim();
  for (const { key } of ACTIVITIES) {
    const model = key === "podobienstwo" ? embed : text;
    if (model) await chooseModel(key, id, model);
  }
  return { id, ...(await checkProvider(id)) };
}
