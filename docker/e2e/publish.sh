#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
registry="${REGISTRY:-192.168.0.150:5050/ks/notepalace}"
version="$(sed -n 's/^ARG OBSIDIAN_VERSION=//p' "$repo_root/docker/e2e/Dockerfile")"

if [ -z "$version" ]; then
  echo "no OBSIDIAN_VERSION in docker/e2e/Dockerfile" >&2
  exit 1
fi

hash="$(cat "$repo_root/docker/e2e/Dockerfile" "$repo_root/package.json" "$repo_root/pnpm-lock.yaml" "$repo_root/pnpm-workspace.yaml" "$repo_root/.npmrc" | sha256sum | cut -c1-8)"

tag="${TAG:-$version-$hash}"

docker build --file "$repo_root/docker/e2e/Dockerfile" --tag "$registry/e2e:$tag" "$repo_root"
docker push "$registry/e2e:$tag"
echo "published $registry/e2e:$tag"
