-- Our tables. Idempotent: run by scripts/setup.ts on every deploy, after the engine's migrations.
CREATE TABLE IF NOT EXISTS pr_settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS pr_prompts (id serial PRIMARY KEY, name text NOT NULL, version int NOT NULL, text text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (name, version));
CREATE TABLE IF NOT EXISTS pr_owner (id int PRIMARY KEY CHECK (id = 1), password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS pr_sessions (token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS pr_login_failures (at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS pr_providers (
  id serial PRIMARY KEY, name text NOT NULL, base_url text NOT NULL, key_enc text, last4 text,
  status text NOT NULL DEFAULT 'niesprawdzony', checked_at timestamptz, models jsonb NOT NULL DEFAULT '[]',
  rev int NOT NULL DEFAULT 1, deleted boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS pr_activities (activity text PRIMARY KEY, provider_id int NOT NULL, model text NOT NULL);
CREATE TABLE IF NOT EXISTS pr_prices (provider_id int NOT NULL, model text NOT NULL, input_usd numeric NOT NULL, output_usd numeric NOT NULL, source text NOT NULL, PRIMARY KEY (provider_id, model));
CREATE TABLE IF NOT EXISTS pr_spend (
  attempt_id bigint PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), activity text NOT NULL, service text NOT NULL, model text,
  reserved_pln numeric NOT NULL, actual_pln numeric, basis text NOT NULL DEFAULT 'rezerwacja');
CREATE INDEX IF NOT EXISTS pr_spend_at ON pr_spend (at);
CREATE TABLE IF NOT EXISTS pr_limit_override (day date PRIMARY KEY, limit_pln numeric NOT NULL);
CREATE TABLE IF NOT EXISTS pr_source_meta (
  source_id text PRIMARY KEY, grp text NOT NULL DEFAULT '', terms text NOT NULL DEFAULT '', site_url text NOT NULL DEFAULT '',
  pause_reason text, origin text NOT NULL DEFAULT 'recznie', created_at timestamptz NOT NULL DEFAULT now(), resumed_at timestamptz);
CREATE TABLE IF NOT EXISTS pr_visit (id int PRIMARY KEY CHECK (id = 1), boundary timestamptz NOT NULL, previous timestamptz, last_seen timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS pr_marks (kind text NOT NULL, key text NOT NULL, label text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (kind, key));
CREATE TABLE IF NOT EXISTS pr_catchups (from_at timestamptz PRIMARY KEY, to_at timestamptz NOT NULL, items jsonb NOT NULL, written boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS pr_articles (article_id text PRIMARY KEY, headline_only boolean NOT NULL DEFAULT false, blocked_reason text, waiting_click boolean NOT NULL DEFAULT false, allowed boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS pr_events (id serial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), kind text NOT NULL, note text NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS pr_state (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE pr_articles ADD COLUMN IF NOT EXISTS tier text;
ALTER TABLE pr_catchups ADD COLUMN IF NOT EXISTS done boolean NOT NULL DEFAULT false;
