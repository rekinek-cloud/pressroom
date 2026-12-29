// The owner's login: one password (scrypt), sessions in the database, a brake on guessing.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { sql } from "@aihot/backend/db";
import { settings, UserError } from "./settings.ts";

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hasOwner(): Promise<boolean> {
  return (await sql`SELECT 1 FROM pr_owner`).length > 0;
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await derive(password, salt, 64)).toString("base64")}`;
}

async function matches(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(".").map((v) => Buffer.from(v, "base64"));
  return timingSafeEqual(await derive(password, salt!, 64), hash!);
}

async function newSession(): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await sql`DELETE FROM pr_sessions WHERE expires_at < now()`;
  await sql`INSERT INTO pr_sessions (token_hash, expires_at) VALUES (${tokenHash(token)}, now() + make_interval(days => ${Number((await settings()).sessionDays)}))`;
  return token;
}

function assertStrong(password: string): void {
  if (password.length < 10) throw new UserError("Hasło musi mieć co najmniej 10 znaków.");
}

/** The first visit sets the owner's password; it works only while there is none. */
export async function createOwner(password: string): Promise<string> {
  assertStrong(password);
  const rows = await sql`INSERT INTO pr_owner (id, password_hash) VALUES (1, ${await hashPassword(password)}) ON CONFLICT DO NOTHING RETURNING id`;
  if (!rows.length) throw new UserError("Konto właściciela już istnieje. Zaloguj się.");
  return newSession();
}

export async function login(password: string): Promise<string> {
  const cfg = await settings();
  const minutes = Number(cfg.loginLockMinutes);
  const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM pr_login_failures WHERE at > now() - make_interval(mins => ${minutes})`;
  if (n >= Number(cfg.loginMaxFailures)) throw new UserError(`Za dużo nieudanych prób. Spróbuj za ${minutes} min.`);
  const [owner] = await sql<{ password_hash: string }[]>`SELECT password_hash FROM pr_owner`;
  if (!owner || !(await matches(password, owner.password_hash))) {
    await sql`INSERT INTO pr_login_failures DEFAULT VALUES`;
    throw new UserError("Hasło się nie zgadza.");
  }
  await sql`DELETE FROM pr_login_failures`;
  return newSession();
}

export async function changePassword(current: string, next: string): Promise<string> {
  const [owner] = await sql<{ password_hash: string }[]>`SELECT password_hash FROM pr_owner`;
  if (!owner || !(await matches(current, owner.password_hash))) throw new UserError("Obecne hasło się nie zgadza.");
  assertStrong(next);
  await sql`UPDATE pr_owner SET password_hash = ${await hashPassword(next)}`;
  await sql`DELETE FROM pr_sessions`;
  return newSession();
}

export async function validSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  return (await sql`SELECT 1 FROM pr_sessions WHERE token_hash = ${tokenHash(token)} AND expires_at > now()`).length > 0;
}

export async function endSession(token: string | undefined): Promise<void> {
  if (token) await sql`DELETE FROM pr_sessions WHERE token_hash = ${tokenHash(token)}`;
}
