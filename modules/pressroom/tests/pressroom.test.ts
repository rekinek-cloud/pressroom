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

test("every setting of the panel has its proof here", () => {
  assert.deepEqual(SETTINGS.map((s) => s.key).filter((k) => !tested.has(k)), []);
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
  await models.updateProvider(providerId, { baseUrl: "http://127.0.0.1:9/v1" });
  await assert.rejects(analyze(id));
  const [none] = await sql`SELECT 1 FROM analyses WHERE article_id = ${id}`;
  assert.equal(none, undefined);
  await models.updateProvider(providerId, { baseUrl: base });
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
