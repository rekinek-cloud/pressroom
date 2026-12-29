-- Private copy only: clones the 80 processed news until there are 10 000 stories.
BEGIN;
CREATE TEMP TABLE base AS SELECT a.id FROM articles a JOIN publications p ON p.article_id = a.id WHERE NOT p.backfill AND a.processing_state = 'analyzed' LIMIT 80;
CREATE TEMP TABLE copies AS SELECT b.id AS old, b.id || '-k' || n AS new, n FROM base b, generate_series(1, 124) n;
INSERT INTO articles SELECT r.* FROM copies c JOIN articles a ON a.id = c.old,
  LATERAL jsonb_populate_record(NULL::articles, to_jsonb(a) || jsonb_build_object('id', c.new, 'identity_key', c.new)) r;
CREATE TEMP TABLE an AS SELECT c.new, nextval(pg_get_serial_sequence('analyses','id')) AS id, to_jsonb(x) AS doc
  FROM copies c JOIN LATERAL (SELECT * FROM analyses WHERE article_id = c.old ORDER BY id DESC LIMIT 1) x ON true;
INSERT INTO analyses OVERRIDING SYSTEM VALUE SELECT r.* FROM an,
  LATERAL jsonb_populate_record(NULL::analyses, an.doc || jsonb_build_object('id', an.id, 'article_id', an.new)) r;
INSERT INTO publications SELECT r.* FROM copies c JOIN publications p ON p.article_id = c.old LEFT JOIN an ON an.new = c.new,
  LATERAL jsonb_populate_record(NULL::publications, to_jsonb(p) || jsonb_build_object('article_id', c.new, 'analysis_id', an.id, 'story_id', NULL, 'fact_id', NULL)) r;
COMMIT;
ANALYZE;
