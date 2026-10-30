#!/usr/bin/env bash
set -uo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
image="notepalace-e2e:local"
name="notepalace-e2e-$$"

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker build --file "$repo_root/docker/e2e/Dockerfile" --tag "$image" "$repo_root" || exit 1
docker create --name "$name" --volume "$repo_root:/src:ro" "$image" >/dev/null || exit 1

status=0
docker start --attach "$name" || status=$?

staged="$(mktemp -d)"
if docker cp "$name:/out/." "$staged" 2>/dev/null && [ -d "$staged/playwright-report" ]; then
  rm -rf "$repo_root/test-results" "$repo_root/playwright-report"
  cp -a "$staged/." "$repo_root/"
else
  echo "no report to copy from the container; leaving the previous one in place" >&2
fi
rm -rf "$staged"

exit "$status"
