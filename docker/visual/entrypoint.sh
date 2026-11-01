#!/usr/bin/env bash
set -uo pipefail

src="${SRC_DIR:-/src}"
work="${WORK_DIR:-/work}"
out="${OUT_DIR:-/out}"
snapshots="playwright/specs/note-form.visual.spec.ts-snapshots"

if [ -d "$src/docker/visual" ] && \
   { ! cmp -s /usr/local/bin/visual-entrypoint "$src/docker/visual/entrypoint.sh" || \
     ! cmp -s /opt/visual/Dockerfile "$src/docker/visual/Dockerfile"; }; then
  echo "the image predates docker/visual; bump the tag and republish" >&2
  exit 1
fi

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

status=0
if [ "${UPDATE_SNAPSHOTS:-0}" = "1" ]; then
  pnpm run test:visual -- --update-snapshots || true
  pnpm run test:visual || status=$?
else
  pnpm run test:visual || status=$?
fi

fail_results() {
  if [ "$status" -eq 0 ]; then
    status=1
  fi
}

copy_out() {
  [ -d "$1" ] || return 0
  cp -a "$1" "$out"/ || return 1
}

copy_out test-results || fail_results
copy_out playwright-report || fail_results
if [ -d "$snapshots" ]; then
  mkdir -p "$out/snapshots" || fail_results
  cp -a "$snapshots"/. "$out/snapshots"/ || fail_results
fi

exit "$status"
