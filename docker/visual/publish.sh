#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
registry="${REGISTRY:-192.168.0.150:5050/ks/notepalace}"
version="$(node -p "require('$repo_root/package.json').devDependencies['@playwright/test']")"
hash="$(cat "$repo_root/docker/visual/Dockerfile" "$repo_root/package.json" "$repo_root/pnpm-lock.yaml" "$repo_root/pnpm-workspace.yaml" "$repo_root/.npmrc" | sha256sum | cut -c1-8)"

tag="${TAG:-$version-$hash}"

docker build --file "$repo_root/docker/visual/Dockerfile" --tag "$registry/visual:$tag" "$repo_root"
docker push "$registry/visual:$tag"
echo "published $registry/visual:$tag"
