#!/bin/sh
# usage: uruchom.sh <script.mjs> [args] — runs a browser walkthrough against the app, without printing the secret.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
GATE=$(sed -n 's/^PRESSROOM_GATE_SECRET=//p' "$here/../../../.env")
export GATE
exec docker run --rm --network proxy-network --user 0 -e GATE -e BASE -e OUT -v "$here:/out" pilot-app-mcp:latest node "/out/$@"
