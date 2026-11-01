#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
registry="${REGISTRY:-192.168.0.150:5050/ks/notepalace}"
version="$(node -p "require('$repo_root/package.json').devDependencies['@playwright/test']")"
tag="${TAG:-$version}"

docker build --file "$repo_root/docker/visual/Dockerfile" --tag "$registry/visual:$tag" "$repo_root"
docker push "$registry/visual:$tag"
echo "published $registry/visual:$tag"
