#!/usr/bin/env bash
# Builds the release archive for <target> the way build-and-release-binary.yml does.
set -euo pipefail
TARGET=$1
# A workflow that built its own extension has already put it in place.
[ -d server/icu-ext ] || gh run download "$EXT_RUN" --repo "$GITHUB_REPOSITORY" -n "sqlite-icu-$TARGET" -D server/icu-ext
npm install -g corepack@latest
corepack enable && corepack enable pnpm
pnpm install --frozen-lockfile
{
  echo "TUNARR_VERSION=icu-prototype"
  echo "TUNARR_BUILD=$(git rev-parse --short HEAD)"
  echo "TUNARR_EDGE_BUILD=false"
  echo "NODE_ENV=production"
  echo "TUNARR_BIND_ADDR=0.0.0.0"
} > .env
cp .env server/.env
cp .env web/.env
set -a; . ./.env; set +a
pnpm turbo bundle --filter=@tunarr/web
pnpm turbo make-bin -- --target "$TARGET" --output-archives
ls -la server/bin
