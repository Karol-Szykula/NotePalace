#!/usr/bin/env bash
set -euo pipefail

kind="${1:-}"

case "$kind" in
  e2e | visual) ;;
  *)
    echo "usage: docker/tag.sh <e2e|visual>" >&2
    exit 1
    ;;
esac

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
dockerfile="$repo_root/docker/$kind/Dockerfile"

if [ "$kind" = "e2e" ]; then
  version="$(sed -n 's/^ARG OBSIDIAN_VERSION=//p' "$dockerfile")"
else
  version="$(node -p "require('$repo_root/package.json').devDependencies['@playwright/test']")"
fi

if [ -z "$version" ]; then
  echo "no version for $kind in $dockerfile" >&2
  exit 1
fi

hash="$(cat \
  "$dockerfile" \
  "$repo_root/package.json" \
  "$repo_root/pnpm-lock.yaml" \
  "$repo_root/pnpm-workspace.yaml" \
  "$repo_root/.npmrc" | sha256sum | cut -c1-8)"

echo "$version-$hash"
