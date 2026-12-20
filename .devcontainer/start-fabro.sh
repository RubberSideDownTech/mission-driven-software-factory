#!/usr/bin/env bash
# Do not restart a running server: it may own active workers.
set -euo pipefail
bind=127.0.0.1:3000
if fabro server status --json | jq -e '.status == "running"' >/dev/null; then
  fabro server status --json | jq -e --arg bind "$bind" '.bind == $bind' >/dev/null || {
    echo "Fabro already runs on another endpoint; stop it when idle before enabling the web UI." >&2
    exit 1
  }
else
  fabro server start --bind "$bind" --web
fi
# Verify the browser route, not just a live API port.
curl --noproxy '*' --fail --silent --show-error --max-time 5 http://localhost:3000/ | grep -F '<title>Fabro</title>' >/dev/null
