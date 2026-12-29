#!/bin/sh
# Builds and starts Pressroom on dev. A deploy does not reset the count of unattended days.
set -eu
cd "$(dirname "$0")/../../.."
dc() { docker compose -f modules/pressroom/deploy/compose.yml --env-file .env "$@"; }
docker run --rm -v /home/dev/backups:/b alpine:latest sh -c 'mkdir -p /b/pressroom && chown 1000:1000 /b/pressroom'
dc build api
dc up -d --wait db
# Recorded before the restart, so that it is not taken for a restart by hand (no table yet on the first deploy).
echo "INSERT INTO pr_events (kind, note) VALUES ('wdrozenie', 'deploy');" |
  dc exec -T db psql -q -U pressroom -d pressroom >/dev/null 2>&1 || true
dc up -d --remove-orphans
dc ps
