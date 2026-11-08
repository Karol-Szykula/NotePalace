#!/bin/sh
set -eu

reports="${REPORTS_DIR:-reports}"
public="${PUBLIC_DIR:-public}"

rm -rf "$public"
mkdir -p "$public"

status=0
for kind in e2e visual; do
  if [ -f "$reports/$kind/index.html" ]; then
    mkdir -p "$public/$kind"
    cp -a "$reports/$kind"/. "$public/$kind"/ || status=1
  fi
done

{
  printf '%s\n' '<!doctype html>' '<html lang="en">' '<head>'
  printf '%s\n' '<meta charset="utf-8">' '<title>NotePalace test reports</title>'
  printf '%s\n' \
    '<style>' \
    '  :root { color-scheme: dark; }' \
    '  body { background: #1e1e1e; color: #dddddd; font-family: system-ui, sans-serif; margin: 2rem; }' \
    '  a { color: #8ab4f8; }' \
    '</style>'
  printf '%s\n' '</head>' '<body>' '<h1>Test reports</h1>' '<ul>'
  for kind in e2e visual; do
    if [ -f "$public/$kind/index.html" ]; then
      printf '<li><a href="./%s/">%s</a></li>\n' "$kind" "$kind"
    else
      printf '<li>%s: no report from this run</li>\n' "$kind"
    fi
  done
  printf '%s\n' '</ul>' '</body>' '</html>'
} >"$public/index.html"

exit "$status"
