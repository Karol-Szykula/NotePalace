#!/usr/bin/env bash
set -uo pipefail

src="${SRC_DIR:-/src}"
work="${WORK_DIR:-/work}"
out="${OUT_DIR:-/out}"

if [ -d "$src/docker/e2e" ] && \
   { ! cmp -s /usr/local/bin/e2e-entrypoint "$src/docker/e2e/entrypoint.sh" || \
     ! cmp -s /opt/e2e/Dockerfile "$src/docker/e2e/Dockerfile"; }; then
  echo "the image predates docker/e2e; bump the tag and republish" >&2
  exit 1
fi

mkdir -p "$work" "$out"
if [ "$src" != "$work" ]; then
  rsync -a --delete \
    --exclude .env \
    --exclude .git \
    --exclude coverage \
    --exclude main.js \
    --exclude node_modules \
    --exclude playwright-report \
    --exclude test-results \
    "$src"/ "$work"/
fi

cd "$work" || exit 1
pnpm install --frozen-lockfile --prefer-offline --store-dir /opt/pnpm-store || exit 1

status=0
xvfb-run -a --server-args="-screen 0 1400x1000x24" pnpm run test:e2e || status=$?

if [ "$out" != "$work" ]; then
  cp -a test-results playwright-report "$out"/ 2>/dev/null || true
fi

exit "$status"
