import { sql, type Db } from "@aihot/backend/db";
import { SETTING_BY_KEY, SETTINGS, type SettingDef } from "../shared/settings.ts";

export type Settings = Record<string, number | string | boolean>;

/** Read on every use: a change in the panel works at once, in every process. */
export async function settings(db: Db = sql): Promise<Settings> {
  const rows = await db<{ key: string; value: unknown }[]>`SELECT key, value FROM pr_settings`;
  const out: Settings = Object.fromEntries(SETTINGS.map((s) => [s.key, s.default]));
  for (const r of rows) if (SETTING_BY_KEY.has(r.key)) out[r.key] = r.value as number | string | boolean;
  return out;
}

export class UserError extends Error {}

function check(def: SettingDef, raw: unknown): number | string | boolean {
  if (def.type === "number") {
    if (String(raw).trim() === "") throw new UserError(`„${def.label}”: wpisz liczbę.`);
    const n = typeof raw === "number" ? raw : Number(String(raw).replace(",", "."));
    if (!Number.isFinite(n)) throw new UserError(`„${def.label}”: wpisz liczbę.`);
    if (def.min !== undefined && n < def.min) throw new UserError(`„${def.label}”: najmniej ${def.min}.`);
    if (def.max !== undefined && n > def.max) throw new UserError(`„${def.label}”: najwięcej ${def.max}.`);
    return n;
  }
  if (def.type === "bool") return raw === true || raw === "true";
  const text = String(raw ?? "").trim();
  if (!text) throw new UserError(`„${def.label}”: pole nie może być puste.`);
  if (def.type === "choice" && !def.choices?.some((c) => c.value === text)) throw new UserError(`„${def.label}”: wybierz z listy.`);
  if (def.type === "timezone") {
    try { new Intl.DateTimeFormat("pl-PL", { timeZone: text }); }
    catch { throw new UserError("Nie znamy takiej strefy czasowej. Przykład: Europe/Warsaw."); }
  }
  if (def.key === "sourceUtcOffset" && !/^[+-](0\d|1[0-4]):[0-5]\d$/.test(text)) throw new UserError("Wpisz przesunięcie w postaci +01:00.");
  if (def.key === "retryMinutes" && !/^\d{1,4}(\s*,\s*\d{1,4}){0,19}$/.test(text)) throw new UserError("Wpisz liczby minut po przecinku, np. 5, 10, 20.");
  if (def.key === "providerSuggestions" && !text.split("\n").every((line) => !line.trim() || /^[^=]+=\s*https?:\/\/\S+\s*$/.test(line))) throw new UserError("W każdym wierszu: nazwa = adres zaczynający się od http.");
  if (def.key === "rsshubUrl" && !/^https?:\/\/[^\s]+$/.test(text)) throw new UserError("Wpisz adres zaczynający się od http.");
  return text;
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  const def = SETTING_BY_KEY.get(key);
  if (!def) throw new UserError("Nie ma takiego ustawienia.");
  const v = check(def, value);
  await sql`INSERT INTO pr_settings (key, value) VALUES (${key}, ${sql.json(v)})
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

export async function resetSetting(key: string): Promise<void> {
  await sql`DELETE FROM pr_settings WHERE key = ${key}`;
}
