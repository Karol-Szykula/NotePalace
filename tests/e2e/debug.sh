#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$repo_root"

if [ "${1:-}" = "--" ]; then
  shift
fi

pnpm run build
exec pnpm exec playwright test \
  --config playwright.e2e.config.ts \
  "$@" \
  --debug=inspector
