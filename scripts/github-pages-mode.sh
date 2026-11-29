#!/usr/bin/env bash
set -euo pipefail
if ! settings=$(curl -fsS -H "Authorization: Bearer $GH_TOKEN" -H 'Accept: application/vnd.github+json' \
  "$GITHUB_API_URL/repos/$GITHUB_REPOSITORY/pages"); then
  echo 'Cannot verify GitHub Pages settings. Select GitHub Actions as the Pages source.' >&2
  exit 1
fi
if jq -e '.build_type == "workflow" and .cname == "allesteden.bysander.net"' <<<"$settings" >/dev/null; then
  echo custom
elif jq -e '.build_type == "workflow" and (.cname // "") == "" and (.html_url | sub("/$"; "")) == "https://sander-van-damme.github.io/alle-steden"' <<<"$settings" >/dev/null; then
  echo preview
else
  echo 'Unexpected GitHub Pages domain or publishing source. No deployment was made.' >&2
  exit 1
fi
