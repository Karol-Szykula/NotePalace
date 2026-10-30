#!/usr/bin/env bash
set -uo pipefail

mkdir -p /work /out
rsync -a --delete --exclude .env --exclude .git --exclude node_modules /src/ /work/

cd /work || exit 1
pnpm install --frozen-lockfile --offline --store-dir /opt/pnpm-store || exit 1

status=0
xvfb-run -a --server-args="-screen 0 1400x1000x24" pnpm run test:e2e || status=$?

cp -a test-results playwright-report /out/ 2>/dev/null || true
exit "$status"
