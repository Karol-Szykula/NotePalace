#!/bin/sh
set -eu

kind="${1:-}"

case "$kind" in
  e2e | visual) ;;
  *)
    echo "usage: docker/collect-report.sh <e2e|visual>" >&2
    exit 1
    ;;
esac

mkdir -p "reports/$kind"
cp -a playwright-report/. "reports/$kind"/
