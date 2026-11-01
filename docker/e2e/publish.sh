#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
registry="${REGISTRY:-192.168.0.150:5050/ks/notepalace}"
tag="${TAG:-$(bash "$repo_root/docker/tag.sh" e2e)}"

docker build --file "$repo_root/docker/e2e/Dockerfile" --tag "$registry/e2e:$tag" "$repo_root"
docker push "$registry/e2e:$tag"
echo "published $registry/e2e:$tag"
