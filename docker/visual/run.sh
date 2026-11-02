#!/usr/bin/env bash
set -uo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
image="notepalace-visual:local"
name="notepalace-visual-$$"
update="${UPDATE_SNAPSHOTS:-0}"
snapshots="tests/components/note-form.visual.spec.ts-snapshots"

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

mark_failed() {
  if [ "$status" -eq 0 ]; then
    status=1
  fi
}

copy_artifact() {
  local artifact="$1"
  [ -d "$staged/$artifact" ] || return 0
  rm -rf "$repo_root/$artifact"
  cp -a "$staged/$artifact" "$repo_root/"
}

restore_snapshots() {
  [ "$update" = "1" ] || return 0
  if [ ! -d "$staged/snapshots" ]; then
    echo "the container produced no snapshots to restore" >&2
    return 1
  fi
  rm -rf "$repo_root/$snapshots"
  cp -a "$staged/snapshots" "$repo_root/$snapshots"
}

docker build --file "$repo_root/docker/visual/Dockerfile" --tag "$image" "$repo_root" || exit 1
docker create --name "$name" --env "UPDATE_SNAPSHOTS=$update" --volume "$repo_root:/src:ro" "$image" \
  bash /src/docker/visual/entrypoint.sh >/dev/null || exit 1

status=0
docker start --attach "$name" || status=$?

staged="$(mktemp -d)"
if docker cp "$name:/out/." "$staged"; then
  copy_artifact test-results || mark_failed
  copy_artifact playwright-report || mark_failed
  restore_snapshots || mark_failed
else
  echo "could not copy results from the container" >&2
  mark_failed
fi
rm -rf "$staged"

exit "$status"
