#!/usr/bin/env bash
set -uo pipefail

src="${SRC_DIR:-/src}"
work="${WORK_DIR:-/work}"
out="${OUT_DIR:-/out}"

mkdir -p "$work" "$out" || exit 1
if [ "$src" != "$work" ]; then
  rsync -a --delete \
    --exclude .env \
    --exclude .git \
    --exclude coverage \
    --exclude main.js \
    --exclude node_modules \
    --exclude playwright-report \
    --exclude test-results \
    "$src"/ "$work"/ || exit 1
fi

cd "$work" || exit 1
pnpm install --frozen-lockfile --prefer-offline --store-dir /opt/pnpm-store || exit 1

command="${E2E_COMMAND:-pnpm run test:e2e}"

status=0
xvfb-run -a --server-args="-screen 0 1400x1000x24" sh -c "$command" || status=$?

fail_results() {
  if [ "$status" -eq 0 ]; then
    status=1
  fi
}

copy_out() {
  [ "$out" = "$work" ] && return 0
  [ -d "$1" ] || return 0
  cp -a "$1" "$out"/ || return 1
}

copy_out test-results || fail_results
copy_out playwright-report || fail_results

exit "$status"
