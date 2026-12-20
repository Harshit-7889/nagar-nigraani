#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
exec 9>.deploy.lock.local
flock -n 9 || { echo "Deployment already in progress" >&2; exit 1; }
compose=(docker compose -p nagar-prod --env-file .env.production -f compose.prod.yaml)
tag=${1:?Pass a commit SHA or --rollback}
if [[ $tag == --rollback ]]; then
  tag=$(cat .previous.local)
fi
[[ $tag =~ ^[0-9a-f]{7,40}$ ]] || { echo "Expected a commit SHA" >&2; exit 1; }
previous=""
if [[ -s .current.local ]]; then
  previous=$(cat .current.local)
fi
activate() {
  IMAGE_TAG="$1" "${compose[@]}" up -d --wait --wait-timeout 120 --pull never &&
    bash deployment/healthcheck.sh
}
export IMAGE_TAG="$tag"
"${compose[@]}" config --quiet
"${compose[@]}" pull
if ! activate "$tag"; then
  if [[ -n $previous && $previous != "$tag" ]]; then
    echo "Restoring $previous" >&2
    activate "$previous" || { echo "Recovery failed" >&2; exit 2; }
  fi
  exit 1
fi
if [[ -n $previous && $previous != "$tag" ]]; then
  echo "$previous" > .previous.local
fi
echo "$tag" > .current.local
echo "Running $tag"
