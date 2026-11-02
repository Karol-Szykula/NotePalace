#!/usr/bin/env bash
set -uo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
image="notepalace-e2e:local"
name="notepalace-e2e-ui-$$"
port="${UI_PORT:-8099}"
command="pnpm run test:e2e --ui --ui-host=0.0.0.0 --ui-port=${port}"

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker build --file "$repo_root/docker/e2e/Dockerfile" --tag "$image" "$repo_root" || exit 1

flags=(-i)
if [ -t 0 ]; then
  flags=(-it)
fi

status=0
docker run --rm --init --name "$name" \
  --env "E2E_COMMAND=${command}" \
  --publish "127.0.0.1:${port}:${port}" \
  --volume "$repo_root:/src:ro" \
  "${flags[@]}" \
  "$image" bash /src/docker/e2e/entrypoint.sh || status=$?

exit "$status"
