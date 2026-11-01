#!/usr/bin/env bash
set -uo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
image="notepalace-visual:local"
name="notepalace-visual-$$"
update="${UPDATE_SNAPSHOTS:-0}"

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker build --file "$repo_root/docker/visual/Dockerfile" --tag "$image" "$repo_root" || exit 1
docker create --name "$name" --env "UPDATE_SNAPSHOTS=$update" --volume "$repo_root:/src:ro" "$image" >/dev/null || exit 1

status=0
docker start --attach "$name" || status=$?

staged="$(mktemp -d)"
if docker cp "$name:/out/." "$staged" 2>/dev/null; then
  rm -rf "$repo_root/test-results" "$repo_root/playwright-report"
  [ -d "$staged/test-results" ] && cp -a "$staged/test-results" "$repo_root/"
  [ -d "$staged/playwright-report" ] && cp -a "$staged/playwright-report" "$repo_root/"
  if [ "$update" = "1" ] && [ -d "$staged/snapshots" ]; then
    rm -rf "$repo_root/playwright/specs/note-form.visual.spec.ts-snapshots"
    cp -a "$staged/snapshots" "$repo_root/playwright/specs/note-form.visual.spec.ts-snapshots"
  fi
else
  echo "no results to copy from the container" >&2
fi
rm -rf "$staged"

exit "$status"
