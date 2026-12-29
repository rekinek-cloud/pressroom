// The spending limit, keys and prices, and every setting: before, change, effect — without a restart.
import "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

process.env.PRESSROOM_SECRET = "test-pressroom-secret-0123456789abcdef";
const backupDir = mkdtempSync(path.join(tmpdir(), "pressroom-kopie-"));
process.env.PRESSROOM_BACKUP_DIR = backupDir;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a plain .mjs stand-in
const fake: any = await import("./fake-model.mjs");
await new Promise<void>((resolve) => fake.server.listen(0, "127.0.0.1", () => resolve()));
const base = `http://127.0.0.1:${fake.server.address().port}/v1`;

const { sql, closeDb } = await import("@aihot/backend/db");
const { installModules } = await import("@aihot/backend/modules");
const { setupSchema } = await import("../scripts/setup.ts");
const pressroom = (await import("../server.ts")).default;
const { analyze, OLD_NOTE } = await import("../backend/analyze.ts");
const models = await import("../backend/models.ts");
const news = await import("../backend/news.ts");
const sources = await import("../backend/sources.ts");
const spend = await import("../backend/spend.ts");
const { prompt, savePrompt, revertPrompt } = await import("../backend/prompts.ts");
const { saveSetting, resetSetting, settings } = await import("../backend/settings.ts");
const { SETTINGS } = await import("../shared/settings.ts");
const { localDate, localHour } = await import("../backend/time.ts");
const { banner } = await import("../api/routes.ts");
const ops = await import("../backend/ops.ts");

let providerId = 0;
const evidence = (key: string, was: string, change: string, effect: string) => console.log(`USTAWIENIE|${key}|${was}|${change}|${effect}`);
const tested = new Set<string>();
const prove = (key: string, was: unknown, change: unknown, effect: string) => { tested.add(key); evidence(key, String(was), String(change), effect); };

before(async () => {
  await setupSchema();
  installModules([pressroom]);
  await sql`INSERT INTO sources (id, name, kind, config, tier, enabled, owner_entity_id) VALUES ('s1', 'Źródło A', 'rss', '{"feedUrl":"https://a.example/feed"}', 'T2', true, 'a.example')`;
  await sql`INSERT INTO pr_source_meta (source_id, grp, terms, site_url) VALUES ('s1', '', '', '')`;
  providerId = await models.addProvider({ name: "Próbny", baseUrl: base, key: "dobry-klucz-WXYZ" });
  await models.checkProvider(providerId);
  for (const [activity, model] of [["ocena", "probny-maly"], ["pisanie", "probny-duzy"], ["porzadkowanie", "probny-maly"]] as const) {
    await models.chooseModel(activity, providerId, model);
  }
});

after(async () => {
  const { stopBoss } = await import("@aihot/backend/jobs/queue");
  await stopBoss();
  fake.server.close();
  rmSync(backupDir, { recursive: true, force: true });
  await closeDb();
});

let serial = 0;
async function article(title = "Firma Alfa otwiera nową fabrykę w Gdańsku", hoursOld = 1) {
  const id = `art${++serial}`;
  const at = new Date(Date.now() - hoursOld * 3600_000);
  await sql`INSERT INTO articles (id, source_id, identity_key, url, title, excerpt, discovered_at, timeline_at, published_at, body_status)
    VALUES (${id}, 's1', ${id}, ${`https://a.example/${id}`}, ${`${title} ${serial}`}, ${"Spółka poinformowała o otwarciu zakładu, który zatrudni mieszkańców regionu i zacznie pracę wiosną."}, ${at}, ${at}, ${at}, 'ok')`;
  return id;
}

async function run(id: string) {
  fake.seen.length = 0;
  await analyze(id);
  const [row] = await sql<{ summary_zh: string; score: number | null; output: any }[]>`SELECT summary_zh, score, output FROM analyses WHERE article_id = ${id} ORDER BY id DESC LIMIT 1`;
  const system = fake.seen.map((b: any) => b.messages[0].content as string);
  return { ...row!, system, calls: fake.seen.length as number, scoring: system.filter((s: string) => s.includes('"ocena"')).length };
}

test("the key is stored encrypted, shown by its last four characters and replaced without a restart", async () => {
  const [row] = await sql<{ key_enc: string; last4: string }[]>`SELECT key_enc, last4 FROM pr_providers WHERE id = ${providerId}`;
  assert.equal(row!.last4, "WXYZ");
  assert.ok(!row!.key_enc.includes("dobry-klucz"));
  await models.updateProvider(providerId, { key: "zly-klucz-QQQQ" });
  assert.equal((await models.checkProvider(providerId)).status, "zly-klucz");
  await models.updateProvider(providerId, { key: "dobry-klucz-WXYZ" });
  assert.equal((await models.checkProvider(providerId)).status, "dziala");
});

test("a model without a price sends nothing", async () => {
  await models.chooseModel("ocena", providerId, "probny-bez-ceny");
  fake.seen.length = 0;
  await assert.rejects(analyze(await article()), /brak ceny/);
  assert.equal(fake.seen.length, 0);
  assert.deepEqual((await banner()).missingPrice, ["probny-bez-ceny"]);
  await models.chooseModel("ocena", providerId, "probny-maly");
});

test("parallel calls and retries cannot pass the daily limit", async () => {
  // Expensive on purpose: about three calls fit into the limit.
  await models.savePrice(providerId, "probny-maly", "100", "400");
  await saveSetting("dailyLimitPln", 3);
  await sql`DELETE FROM pr_spend`;
  const ids = [];
  for (let i = 0; i < 12; i++) ids.push(await article());
  fake.seen.length = 0;
  const results = await Promise.allSettled(ids.map((id) => analyze(id)));
  const reserved = (await spend.totals("Europe/Warsaw")).today;
  assert.ok(results.some((r) => r.status === "rejected" && /limit dzienny/.test(String(r.reason))));
  assert.ok(reserved <= 3, `spent ${reserved}`);
  // Trying again, as after a restart: the reservations are in the database.
  const before = fake.seen.length;
  await sql`UPDATE pr_spend SET actual_pln = 3, basis = 'szacunek' WHERE attempt_id = (SELECT min(attempt_id) FROM pr_spend)`;
  await assert.rejects(analyze(await article()), /limit dzienny/);
  assert.equal(fake.seen.length, before);
  await spend.raiseToday("20");
  await analyze(await article());
  await sql`DELETE FROM pr_limit_override`;
  await sql`DELETE FROM pr_spend`;
  await models.savePrice(providerId, "probny-maly", "0.1", "0.4");
  await resetSetting("dailyLimitPln");
});

test("settings of the limits and costs", async () => {
  const id = await article();
  await saveSetting("dailyLimitPln", 0);
  await assert.rejects(analyze(id), /limit dzienny/);
  assert.equal((await banner()).limit, "dzienny");
  await resetSetting("dailyLimitPln");
  await analyze(id);
  prove("dailyLimitPln", "10 zł: wpis opracowany", "0 zł", "nic nie wychodzi do modelu, pasek „limit dzienny”; po przywróceniu 10 zł ten sam wpis opracowany");

  await saveSetting("monthlyLimitPln", 0);
  await assert.rejects(analyze(await article()), /limit miesieczny/);
  assert.equal((await banner()).limit, "miesieczny");
  await resetSetting("monthlyLimitPln");
  prove("monthlyLimitPln", "200 zł: opracowuje", "0 zł", "nic nie wychodzi do modelu, pasek „limit miesięczny”");

  await sql`UPDATE pr_spend SET actual_pln = 2 WHERE attempt_id = (SELECT min(attempt_id) FROM pr_spend)`;
  assert.equal((await banner()).near, false);
  await saveSetting("warnPercent", 10);
  assert.equal((await banner()).near, true);
  await resetSetting("warnPercent");
  prove("warnPercent", "80%: przy 2 zł z 10 zł bez ostrzeżenia", "10%", "pasek „zbliżasz się do limitu”");

  const same = await article();
  const cost = async () => {
    await sql`DELETE FROM pr_spend`;
    await sql`DELETE FROM analyses WHERE article_id = ${same}`;
    await sql`DELETE FROM receipts WHERE subject LIKE ${`article:${same}@%`}`;
    await run(same);
    return (await spend.totals("Europe/Warsaw")).today;
  };
  const cheap = await cost();
  await saveSetting("usdPln", 7.4);
  const dear = await cost();
  assert.ok(dear > cheap * 1.8 && dear < cheap * 2.2, `${cheap} ${dear}`);
  await resetSetting("usdPln");
  prove("usdPln", `3,7: opracowanie ${cheap.toFixed(6)} zł`, "7,4", `to samo opracowanie ${dear.toFixed(6)} zł`);
});

test("settings that change what the model is asked and what is stored", async () => {
  const first = await run(await article());
  const writing = (r: { system: string[] }) => r.system.find((s) => s.includes('"tytul"'))!;
  assert.match(writing(first), /polski/);
  await saveSetting("language", "słowacki");
  assert.match(writing(await run(await article())), /słowacki/);
  await resetSetting("language");
  prove("language", "polecenie prosi o „polski”", "słowacki", "następne polecenie prosi o „słowacki”");

  await saveSetting("topics", "Opakowania, Inne");
  assert.ok((await run(await article())).system.some((s: string) => s.includes("Opakowania, Inne")));
  await resetSetting("topics");
  prove("topics", "lista 12 tematów", "Opakowania, Inne", "model dostaje tylko te dwa tematy");

  // The stand-in gives a score between 35 and 94, the same for the same title: the threshold is set around it.
  const id = await article();
  const score = (await run(id)).score!;
  const again = async () => { await sql`DELETE FROM analyses WHERE article_id = ${id}`; await sql`DELETE FROM receipts WHERE subject LIKE ${`article:${id}@%`}`; return run(id); };
  await saveSetting("scoreThreshold", Math.round(score));
  const on = await again();
  assert.equal(on.scoring, 2);
  await saveSetting("secondVote", false);
  const off = await again();
  assert.equal(off.scoring, 1);
  await resetSetting("secondVote");
  prove("secondVote", "włączona: 2 oceny przy progu", "wyłączona", "1 ocena");

  await saveSetting("scoreThreshold", Math.round(score) > 50 ? Math.round(score) - 20 : Math.round(score) + 20);
  await saveSetting("secondVoteBand", 1);
  assert.equal((await again()).scoring, 1);
  await saveSetting("secondVoteBand", 30);
  assert.equal((await again()).scoring, 2);
  await resetSetting("secondVoteBand");
  prove("secondVoteBand", "1 pkt: 20 pkt od progu to 1 ocena", "30 pkt", "2 oceny");

  await saveSetting("writingMode", "wazne");
  await saveSetting("scoreThreshold", 100);
  const low = await again();
  assert.match(low.summary_zh, /Bez streszczenia/);
  await saveSetting("scoreThreshold", 0);
  const high = await again();
  assert.match(high.summary_zh, /streszczenie próbne/);
  prove("scoreThreshold", "100: wpis poniżej progu, bez streszczenia", "0", "ten sam wpis dostaje streszczenie");
  await saveSetting("scoreThreshold", 100);
  await resetSetting("writingMode");
  assert.match((await again()).summary_zh, /streszczenie próbne/);
  await resetSetting("scoreThreshold");
  prove("writingMode", "tylko ważne: poniżej progu sam tytuł", "dla wszystkich", "ten sam wpis dostaje streszczenie");

  const old = await article("Starsza sprawa o porcie", 60);
  assert.equal((await run(old)).summary_zh, OLD_NOTE);
  await saveSetting("freshnessHours", 100);
  await sql`DELETE FROM analyses WHERE article_id = ${old}`;
  assert.notEqual((await run(old)).summary_zh, OLD_NOTE);
  await resetSetting("freshnessHours");
  prove("freshnessHours", "48 godz.: wpis sprzed 60 godz. nie idzie do modelu", "100 godz.", "ten sam wpis opracowany");
});

test("a changed instruction is used at once and can be taken back", async () => {
  const before = (await prompt("ocena")).text;
  await savePrompt("ocena", `${before}\nDODATEK WŁAŚCICIELA`);
  assert.ok((await run(await article())).system[0]!.includes("DODATEK WŁAŚCICIELA"));
  await revertPrompt("ocena", 0);
  assert.ok(!(await run(await article())).system[0]!.includes("DODATEK WŁAŚCICIELA"));
  evidence("polecenia dla modeli", "polecenie początkowe", "dopisane zdanie, potem „wróć do początkowej”", "model dostaje dopisek od następnego wpisu, po powrocie już nie");
});

test("settings of the News screen", async () => {
  const story = (key: string, many: number, score: number) => ({
    key, title: key, summary: "", sources: many, mainSource: "A", mainSourceId: "s1", at: new Date(), topic: "Inne", badge: null, update: false, followed: false, saved: false, lowered: false, score, why: "",
  });
  const all = [...Array.from({ length: 30 }, (_, i) => story(`m${i}`, 3, 50)), ...Array.from({ length: 30 }, (_, i) => story(`p${i}`, 1, 65 + (i % 30)))];
  const lengths = async () => {
    const { short } = news.split(all, await settings());
    return { all: short.length, single: short.filter((s) => s.sources === 1).length };
  };
  assert.deepEqual(await lengths(), { all: 20, single: 5 });
  await saveSetting("shortListSize", 30);
  assert.equal((await lengths()).all, 30);
  await resetSetting("shortListSize");
  prove("shortListSize", "20 spraw na krótkiej liście", 30, "30 spraw");
  await saveSetting("singleSourceSlots", 8);
  assert.equal((await lengths()).single, 8);
  await resetSetting("singleSourceSlots");
  prove("singleSourceSlots", "5 z jednego źródła", 8, "8 z jednego źródła");
  await saveSetting("singleSourceMinScore", 93);
  assert.equal((await lengths()).single, 2);
  await resetSetting("singleSourceMinScore");
  prove("singleSourceMinScore", "od oceny 70: 5 spraw z jednego źródła", 93, "tylko 2 mają taką ocenę");

  const boundary = async (hoursAway: number) => {
    const seen = new Date(Date.now() - hoursAway * 3600_000);
    await sql`DELETE FROM pr_visit`;
    await sql`INSERT INTO pr_visit (id, boundary, last_seen) VALUES (1, ${new Date(seen.getTime() - 3600_000)}, ${seen})`;
    return news.visit(await settings());
  };
  const stayed = await boundary(2);
  assert.equal(stayed.previous, null);
  await saveSetting("visitBreakHours", 1);
  assert.notEqual((await boundary(2)).previous, null);
  await resetSetting("visitBreakHours");
  prove("visitBreakHours", "4 godz.: powrót po 2 godz. to ta sama wizyta", "1 godz.", "nowa wizyta, granica „od ostatniego razu” się przesuwa");
  assert.equal((await boundary(48)).away, null);
  await saveSetting("summaryAfterDays", 1);
  assert.notEqual((await boundary(48)).away, null);
  await resetSetting("summaryAfterDays");
  prove("summaryAfterDays", "3 dni: po 2 dniach bez streszczenia", "1 dzień", "streszczenie nieobecności");
});

test("settings of sources", async () => {
  const add = async (n: number) => {
    const { id } = await sources.addSource({ name: `Nowe ${n}`, kind: "rss", config: { feedUrl: `https://n${n}.example/feed` }, weight: "media" });
    const [row] = await sql<{ interval_minutes: number; config: any }[]>`SELECT interval_minutes, config FROM sources WHERE id = ${id}`;
    return row!;
  };
  assert.equal((await add(1)).config._aihot.initialBackfillLimit, 5);
  await saveSetting("backfillCount", 2);
  assert.equal((await add(2)).config._aihot.initialBackfillLimit, 2);
  await resetSetting("backfillCount");
  prove("backfillCount", "nowe źródło bierze 5 starych wpisów", 2, "następne bierze 2");
  await saveSetting("minIntervalMinutes", 120);
  assert.equal((await add(3)).interval_minutes, 120);
  await resetSetting("minIntervalMinutes");
  prove("minIntervalMinutes", "co 30 min", "120 min", "nowe źródło co 120 min, starsze są podnoszone przy najbliższym sprawdzeniu (co 5 min)");

  for (const [i, days] of [20, 19, 18].entries()) {
    await sql`INSERT INTO articles (id, source_id, identity_key, url, title, discovered_at, timeline_at, published_at) VALUES (${`q${i}`}, 's1', ${`q${i}`}, ${`https://a.example/q${i}`}, 'x', now() - interval '30 days' + ${i} * interval '1 minute', now(), now() - ${days} * interval '1 day')`;
  }
  await sql`DELETE FROM analyses WHERE article_id LIKE 'art%'`;
  await sql`DELETE FROM publications WHERE source_id = 's1'`;
  await sql`UPDATE articles SET published_at = now() - interval '18 days', discovered_at = now() - interval '31 days' WHERE id LIKE 'art%'`;
  const silent = async () => (await sources.listSources()).find((s) => s.id === "s1")!.silent;
  assert.ok(await silent());
  await saveSetting("silentMinDays", 30);
  assert.equal(await silent(), null);
  await resetSetting("silentMinDays");
  prove("silentMinDays", "7 dni: źródło ciche od 18 dni jest zgłoszone", "30 dni", "nie jest zgłoszone");
  await sql`DELETE FROM articles WHERE id LIKE 'art%'`;
  await sql`UPDATE articles SET published_at = now() - interval '20 days' WHERE id = 'q0'`;
  await sql`UPDATE articles SET published_at = now() - interval '14 days' WHERE id = 'q1'`;
  await sql`UPDATE articles SET published_at = now() - interval '8 days' WHERE id = 'q2'`;
  await saveSetting("silentFactor", 2);
  assert.equal(await silent(), null);
  await sql`UPDATE articles SET published_at = now() - interval '16 days' WHERE id = 'q1'`;
  await sql`UPDATE articles SET published_at = now() - interval '14 days' WHERE id = 'q2'`;
  assert.ok(await silent());
  await saveSetting("silentFactor", 30);
  assert.equal(await silent(), null);
  await resetSetting("silentFactor");
  prove("silentFactor", "2 razy: cisza dłuższa niż dwa zwykłe odstępy jest zgłoszona", "30 razy", "nie jest zgłoszona");
});

test("time zone, dates without a zone and wrong values", async () => {
  const at = new Date("2026-12-01T23:30:00Z");
  assert.equal(localDate("Europe/Warsaw", at), "2026-12-02");
  await saveSetting("timezone", "America/New_York");
  assert.equal(localDate(String((await settings()).timezone), at), "2026-12-01");
  assert.equal(localHour(String((await settings()).timezone), at), 18);
  await resetSetting("timezone");
  prove("timezone", "Europe/Warsaw: 23:30 UTC to już następny dzień", "America/New_York", "ten sam moment to poprzedni dzień, godzina 18");

  const dates = await import("@aihot/backend/sources/dates");
  const parse = () => dates.parseLooseDate("2026-12-01 12:00:00")!;
  await models.applyModels();
  const utc = parse().toISOString();
  await saveSetting("sourceUtcOffset", "+01:00");
  await models.applyModels();
  const shifted = parse().toISOString();
  assert.notEqual(utc, shifted);
  await resetSetting("sourceUtcOffset");
  await models.applyModels();
  prove("sourceUtcOffset", `+00:00: „12:00” to ${utc.slice(11, 16)} UTC`, "+01:00", `„12:00” to ${shifted.slice(11, 16)} UTC`);

  await assert.rejects(saveSetting("timezone", "Mars/Olympus"));
  await assert.rejects(saveSetting("dailyLimitPln", "dużo"));
});

test("settings of the helper for pages without a feed and of the backups", async () => {
  const asked: string[] = [];
  const hub = createServer((req, res) => {
    asked.push(req.url!);
    res.end(JSON.stringify({ "example.com": { ".": [{ title: "Wiadomości", source: "/news", target: "/example/news" }] } }));
  });
  await new Promise<void>((resolve) => hub.listen(0, "127.0.0.1", () => resolve()));
  const address = `http://127.0.0.1:${(hub.address() as { port: number }).port}`;
  const routes = async () => sources.rsshubRoutes(new URL("https://example.com/news"), String((await settings()).rsshubUrl));
  await saveSetting("rsshubUrl", address);
  assert.deepEqual((await routes()).map((r) => r.url), [`${address}/example/news`]);
  assert.deepEqual(asked, ["/api/radar/rules"]);
  await resetSetting("rsshubUrl");
  hub.close();
  prove("rsshubUrl", "http://rsshub:1200: ten adres", "adres innej usługi", "pytanie o drogę idzie pod nowy adres i stamtąd pochodzi kanał");

  const day = async () => (await sql<{ day: string }[]>`SELECT value->>'day' AS day FROM pr_state WHERE key = 'backup'`)[0]?.day;
  // 01:30 UTC is 02:30 in Warsaw: before three o'clock, after two.
  const night = new Date("2026-12-10T01:30:00Z");
  await sql`INSERT INTO pr_state (key, value) VALUES ('backup', ${sql.json({ day: "2026-12-09", ok: true, size: 1 })})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  await ops.runBackupIfDue(night);
  assert.equal(await day(), "2026-12-09");
  await saveSetting("backupHour", 2);
  await ops.runBackupIfDue(night);
  assert.equal(await day(), "2026-12-10");
  await resetSetting("backupHour");
  prove("backupHour", "3: o 2:30 kopii jeszcze nie ma", 2, "o 2:30 kopia powstaje");

  const old = path.join(backupDir, "pressroom-2000-01-01.dump");
  const aged = () => {
    writeFileSync(old, "x");
    const then = new Date(Date.now() - 5 * 86_400_000);
    utimesSync(old, then, then);
  };
  aged();
  await ops.backup("2026-12-11", Number((await settings()).backupKeepDays));
  assert.ok(existsSync(old));
  await saveSetting("backupKeepDays", 3);
  await ops.backup("2026-12-12", Number((await settings()).backupKeepDays));
  assert.ok(!existsSync(old));
  await resetSetting("backupKeepDays");
  prove("backupKeepDays", "14 dni: kopia sprzed 5 dni zostaje", 3, "kopia sprzed 5 dni jest usuwana");
});

test("a report without a date is news, and one of the first import stays in the archive", async () => {
  const fresh = await article("Komunikat bez daty o nowym moście");
  const imported = await article("Stary komunikat bez daty o szkole");
  await sql`UPDATE articles SET published_at = NULL, backfill = true, backfill_reason = 'unknown-publication-time' WHERE id = ${fresh}`;
  await sql`UPDATE articles SET published_at = NULL, backfill = true, backfill_reason = 'initial-import' WHERE id = ${imported}`;
  assert.ok((await run(fresh)).calls > 0);
  assert.equal((await run(imported)).summary_zh, OLD_NOTE);
  const [row] = await sql<{ backfill: boolean }[]>`SELECT backfill FROM articles WHERE id = ${fresh}`;
  assert.equal(row!.backfill, false);
});

test("a report with only a headline is judged, and the analysis does not wait for its page again", async () => {
  const id = await article("Sam nagłówek o zmianie przepisów");
  await sql`UPDATE articles SET excerpt = NULL, body_status = 'unconfirmed' WHERE id = ${id}`;
  assert.ok((await run(id)).summary_zh.endsWith("Znany jest tylko nagłówek."));
  assert.equal(pressroom.overrides!.judgesHeadlines, true);
});

test("a refused key or a dead provider makes the report wait, however long it takes", async () => {
  const { processArticle } = await import("@aihot/backend/jobs/content");
  const state = async (id: string) => (await sql<{ processing_state: string; processing_attempts: number }[]>`SELECT processing_state, processing_attempts FROM articles WHERE id = ${id}`)[0]!;
  const gone = createServer();
  await new Promise<void>((resolve) => gone.listen(0, "127.0.0.1", () => resolve()));
  const dead = `http://127.0.0.1:${(gone.address() as { port: number }).port}/v1`;
  gone.close();
  for (const change of [{ key: "zly-klucz-1234" }, { key: "dobry-klucz-WXYZ", baseUrl: dead }]) {
    const id = await article(`Sprawa czekająca na dostawcę`);
    await sql`UPDATE articles SET processing_attempts = 8 WHERE id = ${id}`;
    await models.updateProvider(providerId, change);
    assert.equal((await processArticle(id)).state, "waiting");
    assert.deepEqual({ ...(await state(id)) }, { processing_state: "new", processing_attempts: 8 });
  }
  await models.updateProvider(providerId, { baseUrl: base, key: "dobry-klucz-WXYZ" });
});

test("a price of zero listed by a provider is no price", async () => {
  const listed = createServer((req, res) => {
    if (req.url !== "/v1/models") return void res.writeHead(404).end();
    res.end(JSON.stringify({ data: [{ id: "darmowy-niby", pricing: { prompt: "0", completion: "0" } }] }));
  });
  await new Promise<void>((resolve) => listed.listen(0, "127.0.0.1", () => resolve()));
  const id = await models.addProvider({ name: "Zera", baseUrl: `http://127.0.0.1:${(listed.address() as { port: number }).port}/v1`, key: "klucz-zera" });
  await models.checkProvider(id);
  assert.equal((await models.prices()).filter((p) => p.provider_id === id).length, 0);
  await models.deleteProvider(id);
  listed.close();
});

test("a refresh nobody asked for does not keep the visit going", async () => {
  const cfg = await settings();
  const seen = new Date("2026-12-01T10:00:00Z");
  await sql`DELETE FROM pr_visit`;
  await sql`INSERT INTO pr_visit (id, boundary, last_seen) VALUES (1, ${new Date("2026-11-30T10:00:00Z")}, ${seen})`;
  await news.visit(cfg, new Date("2026-12-01T11:00:00Z"), false);
  const morning = await news.visit(cfg, new Date("2026-12-02T08:00:00Z"));
  assert.equal(morning.boundary.toISOString(), seen.toISOString());
});

test("while the model does not answer the item waits, and afterwards nothing is paid twice", async () => {
  const id = await article();
  await models.updateProvider(providerId, { baseUrl: "http://127.0.0.1:9/v1", key: "dobry-klucz-WXYZ" });
  await assert.rejects(analyze(id));
  const [none] = await sql`SELECT 1 FROM analyses WHERE article_id = ${id}`;
  assert.equal(none, undefined);
  await models.updateProvider(providerId, { baseUrl: base, key: "dobry-klucz-WXYZ" });
  const done = await run(id);
  assert.ok(done.calls >= 3);
  // The job delivered again, as after a crash: the answers already paid for are reused.
  await sql`DELETE FROM analyses WHERE article_id = ${id}`;
  assert.equal((await run(id)).calls, 0);
});

test("a story already seen returns only with a new fact", async () => {
  const { publishArticle } = await import("@aihot/backend/publication/publish");
  const published = async (title: string) => {
    const id = await article(title);
    await run(id);
    await publishArticle(id);
    return id;
  };
  const seen = await published("Sprawa o moście");
  const boundary = new Date();
  await sql`UPDATE analyses SET created_at = ${new Date(boundary.getTime() - 60_000)} WHERE article_id = ${seen}`;
  const again = await published("Zupełnie inna sprawa o szkole");
  const key = `a${again}`;
  assert.ok((await news.since(boundary)).some((s) => s.key === key));
  assert.ok(!(await news.since(boundary)).some((s) => s.key === `a${seen}`));

  // The later report joins the seen story: with the same fact it stays away, with a new one it returns.
  const [story] = await sql<{ id: number }[]>`INSERT INTO stories (public_id, title) VALUES (gen_random_uuid(), 'Sprawa') RETURNING id`;
  await sql`UPDATE publications SET story_id = ${story!.id}, fact_id = NULL WHERE article_id IN (${seen}, ${again})`;
  const facts = await sql<{ id: number }[]>`INSERT INTO facts (public_id, story_id, title) VALUES (gen_random_uuid(), ${story!.id}, 'fakt 1'), (gen_random_uuid(), ${story!.id}, 'fakt 2') RETURNING id`;
  await sql`UPDATE publications SET fact_id = ${facts[0]!.id} WHERE article_id IN (${seen}, ${again})`;
  assert.ok(!(await news.since(boundary)).some((s) => s.key === `s${story!.id}`));
  await sql`UPDATE publications SET fact_id = ${facts[1]!.id} WHERE article_id = ${again}`;
  const back = (await news.since(boundary)).find((s) => s.key === `s${story!.id}`);
  assert.equal(back?.update, true);
});

test("without the login only the empty page and the health check answer", async () => {
  const { gate, registerRoutes } = await import("../api/routes.ts");
  const Fastify = (await import("fastify")).default;
  const app = Fastify();
  app.addHook("onRequest", gate);
  registerRoutes(app);
  const status = async (url: string, headers: Record<string, string> = {}) => (await app.inject({ url, headers })).statusCode;
  const closed = ["/api/pressroom/news", "/api/pressroom/status", "/api/pressroom/models", "/api/pressroom/sources", "/api/pressroom/settings"];
  for (const url of closed) assert.equal(await status(url), 401, url);
  for (const url of ["/api/public/items", "/feed.xml", "/mcp", "/sitemap.xml", "/robots.txt", "/admin", "/media/x", "/og/x.png"]) assert.equal(await status(url), 404, url);
  // With a login in front: only the proxy's header counts, and no password can be set from inside the network.
  process.env.PRESSROOM_GATE_SECRET = "gate-secret-0123456789abcdef";
  assert.equal(await status("/api/pressroom/status", { "x-pressroom-gate": "zle" }), 401);
  assert.equal(await status("/api/pressroom/status", { "x-pressroom-gate": "gate-secret-0123456789abcdef" }), 200);
  const setup = await app.inject({ method: "POST", url: "/api/pressroom/setup", headers: { "x-pressroom": "1" }, payload: { password: "bardzo-dlugie-haslo" } });
  assert.equal(setup.statusCode, 400);
  const listed = await app.inject({ url: "/api/pressroom/models", headers: { "x-pressroom-gate": "gate-secret-0123456789abcdef" } });
  assert.ok(!listed.body.includes("dobry-klucz") && !listed.body.includes("key_enc"));
  delete process.env.PRESSROOM_GATE_SECRET;
  await app.close();
});

// --- domknięcie etapu 1 ---

const corrections = await import("@aihot/backend/events/corrections");
const { publishArticle } = await import("@aihot/backend/publication/publish");
const auth = await import("../backend/auth.ts");

const published = async (title: string) => {
  const id = await article(title);
  await run(id);
  await publishArticle(id);
  return id;
};
const storyOf = async (id: string) => (await sql<{ story_id: number | null }[]>`SELECT story_id FROM publications WHERE article_id = ${id}`)[0]!.story_id;
const newStory = async (...ids: string[]) => {
  const [story] = await sql<{ id: number }[]>`INSERT INTO stories (public_id, title) VALUES (gen_random_uuid(), 'Sprawa') RETURNING id`;
  const [fact] = await sql<{ id: number; public_id: string }[]>`INSERT INTO facts (public_id, story_id, title) VALUES (gen_random_uuid(), ${story!.id}, 'fakt') RETURNING id, public_id`;
  for (const id of ids) {
    await sql`INSERT INTO fact_articles (fact_id, article_id, role) VALUES (${fact!.id}, ${id}, 'report')`;
    await publishArticle(id);
  }
  return { story: Number(story!.id), fact: fact!.public_id };
};

test("„Śledź” and „Zapisz” survive joining, merging and separating", async () => {
  const marked = await published("Sprawa o nowej elektrowni");
  const other = await published("Druga relacja o elektrowni");
  for (const kind of ["follow", "save"]) await news.mark(kind, `a${marked}`, true);
  const kept = async (where: string) => {
    for (const kind of ["follow", "save"] as const) {
      assert.deepEqual((await news.marked(kind)).map((s) => s.key), [where], `${kind} ${where}`);
    }
  };
  await kept(`a${marked}`);

  const first = await newStory(marked, other);
  assert.equal(await storyOf(marked), first.story);
  await kept(`s${first.story}`);
  assert.equal((await news.storyDetail(`a${marked}`)).story.followed, true);

  const second = await newStory(await published("Trzecia relacja"));
  await corrections.mergeStories(first.story, second.story, "próba", "test");
  await kept(`s${second.story}`);

  await corrections.detachFromFact(other, "próba", "test");
  await kept(`s${second.story}`);
  await corrections.detachFromFact(marked, "próba", "test");
  await kept(`a${marked}`);
  assert.equal((await news.storyDetail(`s${second.story}`)).story.followed, false);

  for (const kind of ["follow", "save"]) await news.mark(kind, `a${marked}`, false);
  assert.equal((await news.marked("follow")).length, 0);
  // A mark saved the old way (by the card's key) is carried over.
  await sql`INSERT INTO pr_marks (kind, key) VALUES ('save', ${`a${marked}`}), ('follow', ${`s${second.story}`})`;
  await setupSchema();
  assert.deepEqual((await news.marked("save")).map((s) => s.key), [`a${marked}`]);
  assert.deepEqual((await news.marked("follow")).map((s) => s.key), [`s${second.story}`]);
  await sql`DELETE FROM pr_marks`;
});

test("without a model grouping waits, and joins when the model is back; a separation stays", async () => {
  const { groupArticle } = await import("@aihot/backend/events/group");
  const status = async (id: string) => (await sql<{ grouping_status: string }[]>`SELECT grouping_status FROM articles WHERE id = ${id}`)[0]!.grouping_status;
  await sql`UPDATE articles SET grouping_status = 'complete' WHERE grouping_status = 'pending'`;
  const a = await published("PARA Koncern Orion kupuje hutę Stalmet");
  const b = await published("PARA Koncern Orion kupuje dużą hutę Stalmet");
  // Nothing joins without asking, so that the question to the model really goes out.
  for (const key of ["th_factAutoCos", "th_factAutoPvCos", "th_factAutoUltraCos"]) await saveSetting(key, 1);
  await models.applyModels();
  // No model of likeness: nothing is joined by plain rules, both wait.
  for (const id of [a, b]) await assert.rejects(groupArticle(id), /grouping|no embedding/);
  assert.equal(await status(a), "pending");
  await models.savePrice(providerId, "probne-wektory", "0.02", "0");
  await models.chooseModel("podobienstwo", providerId, "probne-wektory");
  // No model for the question, then a refused key: both leave the reports waiting, not failed.
  await groupArticle(a);
  await assert.rejects(groupArticle(b));
  assert.equal(await status(b), "pending");
  await models.chooseModel("laczenie", providerId, "probny-maly");
  await models.updateProvider(providerId, { key: "zly-klucz-QQQQ" });
  await assert.rejects(groupArticle(b));
  assert.equal(await status(b), "pending");
  await models.updateProvider(providerId, { key: "dobry-klucz-WXYZ" });
  await models.checkProvider(providerId);
  await saveSetting("temp_laczenie", 0.4);
  await saveSetting("len_laczenie", 777);
  fake.seen.length = 0;
  await groupArticle(b);
  assert.ok(fake.seen.length > 0, "the model was asked");
  for (const body of fake.seen) {
    assert.ok(!/\p{Script=Han}/u.test(body.messages.map((m: any) => m.content).join("")), body.messages[1].content);
    assert.deepEqual([body.temperature, body.max_tokens ?? body.max_completion_tokens], [0.4, 777]);
  }
  await resetSetting("temp_laczenie");
  await resetSetting("len_laczenie");
  prove("temp_laczenie", "0", "0,4", "tyle dostaje model przy pytaniu o łączenie");
  prove("len_laczenie", 512, 777, "tyle dostaje model przy pytaniu o łączenie");
  assert.equal(await status(b), "complete");
  assert.equal(await storyOf(a), await storyOf(b));

  await corrections.detachFromFact(b, "Rozdzielone", "wlasciciel");
  await groupArticle(b);
  assert.notEqual(await storyOf(a), await storyOf(b));
  for (const key of ["th_factAutoCos", "th_factAutoPvCos", "th_factAutoUltraCos"]) await resetSetting(key);
  await models.applyModels();
});

test("a new report without a date is news from the start, a first import stays archive", async () => {
  const { decideTimeline, isHistorical } = await import("@aihot/backend/content/materials");
  const now = new Date();
  const fresh = decideTimeline(null, now, null);
  assert.equal(isHistorical({ backfill: fresh.backfill, published_at: null, discovered_at: now }), false);
  const first = decideTimeline(null, now, "first-import");
  assert.equal(isHistorical({ backfill: first.backfill, published_at: null, discovered_at: now }), true);
});

test("the short list is full when few stories have many newsrooms", async () => {
  const story = (i: number, sources: number, score: number) => ({ key: `k${i}`, sources, score, followed: false, lowered: false, update: false, at: new Date() }) as never;
  const all = [story(0, 2, 10), ...Array.from({ length: 30 }, (_, i) => story(i + 1, 1, i * 3))];
  const cfg = await settings();
  const { short, rest } = news.split(all, cfg);
  assert.equal(short.length, 20);
  assert.equal(rest.length, 11);
  // Many newsrooms first; then the highest rated single ones.
  assert.ok(short.some((s) => s.key === "k0"));
  assert.ok(short.some((s) => s.key === "k30") && !short.some((s) => s.key === "k1"));
  // With enough stories of many newsrooms, single ones keep only their room.
  const many = [...Array.from({ length: 30 }, (_, i) => story(i, 2, 50)), ...Array.from({ length: 30 }, (_, i) => story(100 + i, 1, 90))];
  assert.equal(news.split(many, cfg).short.filter((s) => s.sources === 1).length, 5);
});

test("a stored key never goes to a new address", async () => {
  await assert.rejects(models.updateProvider(providerId, { baseUrl: "http://inny.example/v1" }), /ponownego wpisania klucza/);
  const [p] = await sql<{ base_url: string }[]>`SELECT base_url FROM pr_providers WHERE id = ${providerId}`;
  assert.equal(p!.base_url, base);
});

test("„Dlaczego tu?” says at the top only what is at the top", () => {
  const s = { followed: true, lowered: false, update: false, sources: 2, score: 50, primary: false, at: new Date() };
  assert.ok(!news.why(s).includes("jest na górze"));
  assert.match(news.why(s), /Wróci na górę, gdy pojawią się nowe fakty/);
  assert.match(news.why({ ...s, update: true }), /jest na górze/);
  assert.ok(!news.why({ ...s, update: true, lowered: true }).includes("jest na górze"));
});

test("one button sets the provider, the model for texts and the model for likeness", async () => {
  const r = await models.saveSimple({ name: "Drugi", baseUrl: base, key: "dobry-klucz-ABCD", textModel: "probny-duzy", embedModel: "probne-wektory" });
  assert.equal(r.status, "dziala");
  const chosen = await models.activities();
  assert.deepEqual(["ocena", "pisanie", "porzadkowanie", "laczenie"].map((k) => chosen[k as "ocena"]!.model), Array(4).fill("probny-duzy"));
  assert.equal(chosen.podobienstwo!.model, "probne-wektory");
  await models.deleteProvider(r.id);
  for (const [activity, model] of [["ocena", "probny-maly"], ["pisanie", "probny-duzy"], ["porzadkowanie", "probny-maly"]] as const) await models.chooseModel(activity, providerId, model);
  assert.ok((await banner()).noModel.includes("Łączenie w sprawy"));
});

test("the price a provider lists for a model of likeness counts, though its answers are free", async () => {
  fake.info.data = [{ model_name: "probne-wektory", model_info: { mode: "embedding", input_cost_per_token: 1e-8, output_cost_per_token: 0 } }];
  await sql`DELETE FROM pr_prices WHERE model = 'probne-wektory'`;
  await models.checkProvider(providerId);
  await setupSchema();
  const price = (await models.prices()).find((p) => p.provider_id === providerId && p.model === "probne-wektory");
  assert.deepEqual([Number(price!.input_usd), Number(price!.output_usd)], [0.01, 0]);
  fake.info.data = [];
});

test("settings of the advanced group", async () => {
  const set = async (key: string, value: number | string) => { await saveSetting(key, value); await models.applyModels(); };
  const back = async (key: string) => { await resetSetting(key); await models.applyModels(); };

  // The engine's numbers: what the panel says is what the engine reads, without a restart.
  const { THRESHOLDS } = await import("@aihot/backend/events/graph");
  const { GRAY_MIN_CONF } = await import("@aihot/backend/events/group");
  const { RETRY } = await import("@aihot/backend/jobs/content");
  const materials = await import("@aihot/backend/content/materials");
  const relate = await import("@aihot/backend/events/relate");
  const { SIGNAL_MIN_CONF } = await import("@aihot/backend/events/signals");
  const { EMBED_INPUT } = await import("@aihot/backend/providers/embeddings");
  const live: [string, () => unknown, number | string, unknown][] = [
    ["grayOccurrence", () => GRAY_MIN_CONF.occurrence, 0.9, 0.9], ["grayStory", () => GRAY_MIN_CONF.story, 0.9, 0.9],
    ["retryMinutes", () => RETRY.minutes.join(), "1, 2", "1,2"], ["badAnswers", () => RETRY.badAnswers, 5, 5],
    ["extractRetries", () => RETRY.extract, 2, 2], ["outageMinutes", () => RETRY.outageMinutes, 30, 30],
    ["staleOnDiscoveryHours", () => materials.STALE_ON_DISCOVERY_MS, 24, 86_400_000],
    ["tieConfidence", () => relate.TIE_MIN_CONFIDENCE, 0.9, 0.9],
    ["developmentConfidence", () => relate.RELATE_MIN_CONF.development, 0.9, 0.9],
    ["reactionConfidence", () => relate.RELATE_MIN_CONF.reaction, 0.9, 0.9],
    ["sameOccurrenceConfidence", () => relate.RELATE_MIN_CONF.sameOccurrence, 0.9, 0.9],
    ["signalOccurrenceConfidence", () => SIGNAL_MIN_CONF.occurrence, 0.9, 0.9],
    ["signalStoryConfidence", () => SIGNAL_MIN_CONF.story, 0.9, 0.9],
    ["embedChars", () => EMBED_INPUT.chars, 500, 500],
    ...Object.keys(THRESHOLDS).filter((k) => SETTINGS.some((s) => s.key === `th_${k}`)).map((k): [string, () => unknown, number, number] => {
      const def = SETTINGS.find((s) => s.key === `th_${k}`)!;
      const value = def.max === 1 ? 0.5 : Number(def.default) + 1;
      return [def.key, () => (THRESHOLDS as unknown as Record<string, number>)[k], value, value];
    }),
  ];
  for (const [key, read, value, expected] of live) {
    await models.applyModels();
    const was = read();
    await set(key, value);
    assert.equal(read(), expected, key);
    await back(key);
    assert.equal(read(), was, key);
    prove(key, was, value, "silnik od razu liczy z nową wartością");
  }

  // What the model is sent.
  const sent = async (title = "Spółka Delta zmienia zarząd", body?: string) => {
    const id = await article(title);
    if (body) await sql`UPDATE articles SET excerpt = ${body} WHERE id = ${id}`;
    const out = await run(id);
    return { ...out, bodies: fake.seen as any[] };
  };
  const call = (bodies: any[], mark: string) => bodies.find((b) => b.messages[0].content.includes(mark));
  for (const [activity, mark] of [["ocena", '"ocena"'], ["pisanie", '"tytul"'], ["porzadkowanie", '"zakres"']] as const) {
    await set(`temp_${activity}`, 0.7);
    await set(`len_${activity}`, 1333);
    const b = call((await sent()).bodies, mark);
    assert.equal(b.temperature, 0.7);
    assert.equal(b.max_tokens ?? b.max_completion_tokens, 1333);
    await back(`temp_${activity}`);
    await back(`len_${activity}`);
    prove(`temp_${activity}`, "0,1", "0,7", "tyle dostaje model");
    prove(`len_${activity}`, "domyślna", 1333, "tyle dostaje model");
  }
  await set("writingMode", "wazne");
  await set("scoreThreshold", 100);
  await set("temp_tytul", 0.6);
  await set("len_tytul", 1222);
  const title = call((await sent()).bodies, '"tytul"');
  assert.deepEqual([title.temperature, title.max_tokens ?? title.max_completion_tokens], [0.6, 1222]);
  for (const k of ["writingMode", "scoreThreshold", "temp_tytul", "len_tytul"]) await back(k);
  prove("temp_tytul", "0,1", "0,6", "tyle dostaje model przy samym tytule");
  prove("len_tytul", 512, 1222, "tyle dostaje model przy samym tytule");

  const short = "Spółka poinformowała o zmianie.";
  assert.match((await sent("Spółka Zeta", short)).summary_zh, /tylko nagłówek/);
  await set("headlineMinChars", 10);
  assert.ok(!(await sent("Spółka Eta", short)).summary_zh.includes("tylko nagłówek"));
  await back("headlineMinChars");
  prove("headlineMinChars", "80: 31 znaków to sam nagłówek", 10, "ten sam tekst to już treść");
  const zh = "公司宣布管理层发生重大变化。";
  assert.match((await sent("公司甲", zh)).summary_zh, /tylko nagłówek/);
  await set("headlineMinCharsZh", 5);
  assert.ok(!(await sent("公司乙", zh)).summary_zh.includes("tylko nagłówek"));
  await back("headlineMinCharsZh");
  prove("headlineMinCharsZh", "30: 14 znaków to sam nagłówek", 5, "ten sam tekst to już treść");

  const long = `${"a ".repeat(2000)}KONIEC-TEKSTU`;
  const user = (bodies: any[]) => call(bodies, '"ocena"').messages[1].content as string;
  const whole = user((await sent("Długi tekst", long)).bodies);
  await set("inputChars", 1000);
  const cut = user((await sent("Długi tekst", long)).bodies);
  assert.ok(whole.length > 4000 && cut.length < 1300 && cut.includes("KONIEC-TEKSTU"));
  prove("inputChars", `9000: model dostaje ${whole.length} znaków`, 1000, `dostaje ${cut.length} znaków`);
  await set("inputTailChars", 0);
  assert.ok(!user((await sent("Długi tekst", long)).bodies).includes("KONIEC-TEKSTU"));
  await back("inputTailChars");
  await back("inputChars");
  prove("inputTailChars", "2000: koniec tekstu idzie do modelu", 0, "idzie sam początek");

  const writes = (bodies: any[]) => bodies.filter((b) => b.messages[0].content.includes('"tytul"')).length;
  assert.equal(writes((await sent("ZMYSLONA liczba")).bodies), 2);
  await set("numberRepairs", 0);
  assert.equal(writes((await sent("ZMYSLONA liczba")).bodies), 1);
  await back("numberRepairs");
  prove("numberRepairs", "1: piszemy drugi raz", 0, "od razu wstrzymane, bez drugiego wywołania");

  // The summary after an absence.
  const { writeCatchup } = await import("../backend/catchup.ts");
  const from = new Date(Date.now() - 3600_000);
  for (let i = 0; i < 6; i++) await published(`Sprawa do streszczenia ${i}`);
  const catchup = async () => {
    await sql`DELETE FROM pr_catchups`;
    await sql`DELETE FROM receipts WHERE purpose = 'pr_podsumowanie'`;
    fake.seen.length = 0;
    await writeCatchup(from);
    return fake.seen.at(-1);
  };
  const lines = (b: any) => (b.messages[1].content as string).split("\n").length;
  const before = lines(await catchup());
  await set("catchupItems", 3);
  await set("catchupSingleSlots", 3);
  await set("temp_podsumowanie", 0.5);
  await set("len_podsumowanie", 1444);
  const b = await catchup();
  assert.equal(lines(b), 3);
  assert.deepEqual([b.temperature, b.max_tokens ?? b.max_completion_tokens], [0.5, 1444]);
  await set("catchupSingleSlots", 0);
  await set("catchupItems", 12);
  assert.ok(lines(await catchup()) > 3);
  for (const k of ["catchupItems", "catchupSingleSlots", "temp_podsumowanie", "len_podsumowanie"]) await back(k);
  prove("catchupItems", `12: model dostaje ${before} spraw`, 3, "dostaje 3");
  prove("catchupSingleSlots", "4", 0, "sprawy z jednego źródła zajmują tylko wolne miejsca");
  prove("temp_podsumowanie", "0,1", "0,5", "tyle dostaje model");
  prove("len_podsumowanie", 900, 1444, "tyle dostaje model");
  const slow = createServer((_req, _res) => { /* never answers */ });
  await new Promise<void>((resolve) => slow.listen(0, "127.0.0.1", () => resolve()));
  await set("catchupSeconds", 10);
  await models.updateProvider(providerId, { baseUrl: `http://127.0.0.1:${(slow.address() as { port: number }).port}/v1`, key: "dobry-klucz-WXYZ" });
  const t0 = Date.now();
  await catchup();
  assert.ok(Date.now() - t0 < 30_000);
  const [row] = await sql<{ done: boolean; written: boolean }[]>`SELECT done, written FROM pr_catchups`;
  assert.deepEqual({ ...row! }, { done: true, written: false });
  slow.closeAllConnections();
  slow.close();
  await models.updateProvider(providerId, { baseUrl: base, key: "dobry-klucz-WXYZ" });
  await back("catchupSeconds");
  prove("catchupSeconds", "60 s", 10, "po 10 s bez odpowiedzi zostaje sama lista spraw");

  // Collection and the count of days.
  await sql`UPDATE sources SET last_ok_at = now() - interval '90 minutes' WHERE enabled`;
  assert.equal((await news.collectionStatus(await settings())).stopped, false);
  await set("stoppedAfterMinutes", 30);
  await set("minIntervalMinutes", 10);
  assert.equal((await news.collectionStatus(await settings())).stopped, true);
  await back("stoppedAfterMinutes");
  await back("minIntervalMinutes");
  prove("stoppedAfterMinutes", "120 min: pobranie sprzed 90 min to nie przerwa", 30, "ekran mówi, że zbieranie stoi");
  const gaps = async () => (await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM pr_events WHERE kind = 'przerwa'`)[0]!.n;
  const watched = async () => {
    await sql`INSERT INTO pr_state (key, value, updated_at) VALUES ('watch', '{"gap":false}', now() - interval '90 minutes')
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`;
    await sql`UPDATE sources SET last_ok_at = now() WHERE enabled`;
    const was = await gaps();
    await ops.watch();
    return (await gaps()) - was;
  };
  assert.equal(await watched(), 0);
  await set("counterGapMinutes", 60);
  assert.equal(await watched(), 1);
  await back("counterGapMinutes");
  prove("counterGapMinutes", "120 min: 90 min przerwy nie zeruje", 60, "licznik wyzerowany");

  // Suggested addresses and the login.
  process.env.PRESSROOM_GATE_SECRET = "gate-secret-0123456789abcdef";
  const { gate, registerRoutes } = await import("../api/routes.ts");
  const app = (await import("fastify")).default();
  app.addHook("onRequest", gate);
  registerRoutes(app);
  await set("providerSuggestions", "Mój = http://moj.example/v1");
  const screen = (await app.inject({ url: "/api/pressroom/models", headers: { "x-pressroom-gate": "gate-secret-0123456789abcdef" } })).json();
  assert.deepEqual(screen.suggestions, [{ name: "Mój", baseUrl: "http://moj.example/v1" }]);
  await app.close();
  delete process.env.PRESSROOM_GATE_SECRET;
  await back("providerSuggestions");
  prove("providerSuggestions", "trzy podpowiedzi", "Mój = …", "ekran modeli pokazuje tę jedną");

  await sql`DELETE FROM pr_owner`;
  await sql`DELETE FROM pr_login_failures`;
  const days = async () => Number((await sql<{ d: number }[]>`SELECT extract(epoch FROM max(expires_at) - now()) / 86400 AS d FROM pr_sessions`)[0]!.d);
  await sql`DELETE FROM pr_sessions`;
  await set("sessionDays", 2);
  await auth.createOwner("bardzo-dlugie-haslo");
  assert.ok(Math.round(await days()) === 2);
  await back("sessionDays");
  prove("sessionDays", "30 dni", 2, "logowanie wygasa po 2 dniach");
  await set("loginMaxFailures", 3);
  for (let i = 0; i < 3; i++) await assert.rejects(auth.login("zle-haslo-zle"), /nie zgadza/);
  await assert.rejects(auth.login("bardzo-dlugie-haslo"), /Za dużo/);
  prove("loginMaxFailures", "10", 3, "czwarta próba zablokowana");
  await back("loginMaxFailures");
  await set("loginMaxFailures", 3);
  await sql`UPDATE pr_login_failures SET at = now() - interval '10 minutes'`;
  await assert.rejects(auth.login("bardzo-dlugie-haslo"), /Za dużo/);
  await set("loginLockMinutes", 5);
  await auth.login("bardzo-dlugie-haslo");
  await back("loginMaxFailures");
  await back("loginLockMinutes");
  prove("loginLockMinutes", "15 min: po 10 min nadal blokada", 5, "po 10 min można się zalogować");
});

// --- uwagi z pierwszego odbioru, dotąd sprawdzone tylko w kodzie ---

test("a step whose outcome stayed unknown is taken up again (B3)", async () => {
  const { resumeAfterRelease } = await import("@aihot/backend/jobs/content");
  for (const purpose of ["pr_ocena", "pr_pisanie", "structure_article"]) {
    const id = await article("Po przekroczeniu czasu");
    await sql`UPDATE articles SET processing_state = 'failed' WHERE id = ${id}`;
    await resumeAfterRelease({ purpose, subject: `article:${id}@1` }, sql);
    const [row] = await sql<{ processing_state: string }[]>`SELECT processing_state FROM articles WHERE id = ${id}`;
    assert.equal(row!.processing_state, "new", purpose);
  }
});

test("a backlog processed on request shows up in the news (B5)", async () => {
  const id = await article("Zaległa sprawa o kolei", 60);
  await run(id);
  await sql`UPDATE analyses SET created_at = now() - interval '2 hours' WHERE article_id = ${id}`;
  const boundary = new Date(Date.now() - 3600_000);
  await ops.allowBacklog();
  await sql`UPDATE articles SET processing_attempt_tag = 'zalegle' WHERE id = ${id}`;
  await analyze(id, { attemptTag: "zalegle" });
  await publishArticle(id);
  assert.ok((await news.since(boundary)).some((s) => s.key === `a${id}`));
});

test("a failing collection is not shown as a quiet day (B6)", async () => {
  await sql`UPDATE sources SET last_ok_at = now() - interval '5 hours' WHERE enabled`;
  assert.equal((await news.collectionStatus(await settings())).stopped, true);
});

test("a summary of nothing ends, and an interrupted one is written again (B7)", async () => {
  const { writeCatchup, catchupFor } = await import("../backend/catchup.ts");
  const from = new Date(Date.now() + 3600_000);
  await writeCatchup(from, new Date(from.getTime() + 1000));
  assert.deepEqual([(await catchupFor(from))!.done, (await catchupFor(from))!.items.length], [true, 0]);
  await sql`UPDATE pr_catchups SET done = false, created_at = now() - interval '6 minutes' WHERE from_at = ${from}`;
  await writeCatchup(from, new Date(from.getTime() + 1000));
  assert.equal((await catchupFor(from))!.done, true);
});

test("a changed weight of a source works on new reports only (B10)", async () => {
  const before = await published("Sprawa przed zmianą wagi");
  await sql`UPDATE sources SET tier = 'T1' WHERE id = 's1'`;
  const after = await published("Sprawa po zmianie wagi");
  assert.notEqual((await news.storyDetail(`a${before}`)).story.badge, "Źródło pierwotne");
  assert.equal((await news.storyDetail(`a${after}`)).story.badge, "Źródło pierwotne");
  await sql`UPDATE sources SET tier = 'T2' WHERE id = 's1'`;
});

test("a source without dates: what the first list held is not news later", async () => {
  const { collectSource } = await import("@aihot/backend/sources/collect");
  const { config } = await import("@aihot/backend/config");
  config.allowPrivateNetworkFetch = true;
  let items = Array.from({ length: 75 }, (_, i) => i + 1);
  const feed = createServer((_req, res) => {
    res.setHeader("content-type", "application/rss+xml");
    res.end(`<rss version="2.0"><channel><title>Bez dat</title>${items.map((i) => `<item><title>Wpis numer ${i} bez daty</title><link>https://bezdat.example/${i}</link></item>`).join("")}</channel></rss>`);
  });
  await new Promise<void>((resolve) => feed.listen(0, "127.0.0.1", () => resolve()));
  await saveSetting("newSourceMinutes", 90);
  const added = await sources.addSource({ name: "Bez dat", kind: "rss", weight: "media", config: { feedUrl: `http://127.0.0.1:${(feed.address() as { port: number }).port}/rss` } } as never);
  const [row] = await sql<{ interval_minutes: number }[]>`SELECT interval_minutes FROM sources WHERE id = ${added.id}`;
  assert.equal(row!.interval_minutes, 90);
  await resetSetting("newSourceMinutes");
  prove("newSourceMinutes", 30, 90, "nowe źródło dostaje ten odstęp");
  const counts = async () => (await sql<{ all: number; news: number }[]>`
    SELECT count(*)::int AS all, count(*) FILTER (WHERE NOT backfill)::int AS news FROM articles WHERE source_id = ${added.id}`)[0]!;
  await collectSource(added.id, { force: true });
  await collectSource(added.id, { force: true });
  assert.deepEqual({ ...(await counts()) }, { all: 5, news: 0 });
  items = [76, ...items];
  await collectSource(added.id, { force: true });
  assert.deepEqual({ ...(await counts()) }, { all: 6, news: 1 });
  feed.close();
});

test("every setting of the panel has its proof here", () => {
  assert.deepEqual(SETTINGS.map((s) => s.key).filter((k) => !tested.has(k)), []);
});

