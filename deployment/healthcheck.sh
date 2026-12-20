#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
domain=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' \
  "$(docker compose -p nagar-prod --env-file .env.production -f compose.prod.yaml ps -q edge)" | sed -n 's/^DOMAIN=//p')
[[ -n $domain ]]
curl -fsS --retry 8 --retry-all-errors --retry-delay 5 --max-time 10 "https://$domain/" -o /dev/null
curl -fsS --retry 3 --retry-all-errors --max-time 10 "https://$domain/api/health" | grep -q '"status":"ok"'
