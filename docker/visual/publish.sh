#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
env_file="${ENV_FILE:-$repo_root/.env}"

if [ -f "$env_file" ]; then
  while IFS= read -r line; do
    case "$line" in
      "" | \#*) continue ;;
      GITLAB_HOST=* | GITLAB_REGISTRY_PORT=*) export "$line" ;;
    esac
  done < "$env_file"
fi

: "${GITLAB_HOST:?GITLAB_HOST is required in $env_file}"
: "${GITLAB_REGISTRY_PORT:?GITLAB_REGISTRY_PORT is required in $env_file}"
registry="${REGISTRY:-${GITLAB_HOST}:${GITLAB_REGISTRY_PORT}/ks/notepalace}"
tag="${TAG:-$(bash "$repo_root/docker/tag.sh" visual)}"

docker build --provenance=false --sbom=false --file "$repo_root/docker/visual/Dockerfile" --tag "$registry/visual:$tag" "$repo_root"
docker push "$registry/visual:$tag"
echo "published $registry/visual:$tag"
