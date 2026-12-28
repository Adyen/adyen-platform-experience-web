#!/bin/bash

set -e
trap 'rm -rf -- "$STAGING_DIR"' EXIT

# Determine the absolute path of the directory containing this script
SCRIPT_DIR=$( cd -- "$( dirname -- "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )

PROJECT_ROOT=$(dirname $(dirname "$SCRIPT_DIR"))

echo "Changing working directory to project root..."

cd "$PROJECT_ROOT"

RELEASE_LINE=${RELEASE_LINE:-v1}
if [[ ! "$RELEASE_LINE" =~ ^v(1|[2-9][0-9]*)$ ]]; then
  echo "Error: RELEASE_LINE must be v1 or a mainline major (v2 or higher). Received '$RELEASE_LINE'." >&2
  exit 1
fi

ARCHIVE_NAME="platform-components-${RELEASE_LINE}_cdn.tar.gz"
BUILD_SCRIPT="build:cdn:demo"
if [[ "$DEPLOY_ENV" == "live" ]]; then
  BUILD_SCRIPT="build:cdn"
fi
ASSETS_DIR="./packages/shared/assets/src"
SDK_TRANSLATIONS_DIR="./packages/sdk/translations"
DISPUTES_CONFIG_DIR="./packages/domains/disputes/domain/src/config"
PAY_BY_LINK_CONFIG_DIR="./packages/domains/payByLink/domain/src/config"
CAPITAL_CONFIG_DIR="./packages/domains/capital/domain/src/config"
CASH_OUT_CONFIG_DIR="./packages/domains/cashOut/domain/src/config"
CDN_DIR="./dist-cdn"
ENTRY_FILE="$CDN_DIR/adyen-platform-experience-web.js"
CHUNKS_DIR="$CDN_DIR/chunks"
CSS_FILE="$CDN_DIR/adyen-platform-experience-web.css"
STAGING_DIR=$(mktemp -d)

echo "Running the build process from directory: $(pwd)"
if [[ "${SKIP_CDN_BUILD:-false}" == "true" ]]; then
  echo "Using the existing CDN build output"
else
  pnpm run "$BUILD_SCRIPT"
  echo "Build complete"
fi

echo "Verifying required paths exist..."
if [[ ! -d "$ASSETS_DIR" ]]; then
  echo "Error: Assets directory not found at '$PROJECT_ROOT/$ASSETS_DIR'. Aborting" >&2
  exit 1
fi
if [[ ! -d "$SDK_TRANSLATIONS_DIR" ]]; then
  echo "Error: SDK translations directory not found at '$PROJECT_ROOT/$SDK_TRANSLATIONS_DIR'. Aborting" >&2
  exit 1
fi
for REQUIRED_PATH in "$ENTRY_FILE" "$CHUNKS_DIR" "$CSS_FILE"; do
  if [[ ! -e "$REQUIRED_PATH" ]]; then
    echo "Error: CDN build output not found at '$PROJECT_ROOT/$REQUIRED_PATH'. Aborting" >&2
    exit 1
  fi
done
echo "All paths verified"

echo "Preparing staging directory for archive"

echo "Copying assets to staging area..."
cp -r "$ASSETS_DIR" "$STAGING_DIR/assets"

echo "Building the CDN translations tree (keys, locale values, translator index) ..."
rm -rf "$STAGING_DIR/assets/translations"
node "$SCRIPT_DIR/build-translations-tree.mjs" "$SDK_TRANSLATIONS_DIR" "$STAGING_DIR/assets/translations"

# Conditionally copy the ES module bundle based on the environment
if [[ "$DEPLOY_ENV" != "live" ]]; then
  echo "Copying ES module entry and chunks..."
  cp "$ENTRY_FILE" "$STAGING_DIR/adyen-platform-experience-web.js"
  cp -r "$CHUNKS_DIR" "$STAGING_DIR/chunks"
  echo "export * from './adyen-platform-experience-web.js';" > "$STAGING_DIR/index.js"
  echo "Copying CSS file..."
  cp "$CSS_FILE" "$STAGING_DIR/adyen-platform-experience-web.css"
  node "$SCRIPT_DIR/stage-demo.mjs" "$CDN_DIR" "$STAGING_DIR"
else
  echo "Skipping ES module bundle and CSS files copy for LIVE environment."
fi

echo "Copying capital domain config to staging area..."
mkdir -p "$STAGING_DIR/config/capital"
cp "$CAPITAL_CONFIG_DIR"/*.json "$STAGING_DIR/config/capital/"

echo "Copying cashOut domain config to staging area..."
mkdir -p "$STAGING_DIR/config/cashOut"
cp "$CASH_OUT_CONFIG_DIR"/*.json "$STAGING_DIR/config/cashOut/"

echo "Copying disputes domain config to staging area..."
mkdir -p "$STAGING_DIR/config/disputes"
cp "$DISPUTES_CONFIG_DIR"/*.json "$STAGING_DIR/config/disputes/"

echo "Copying payByLink domain config to staging area..."
mkdir -p "$STAGING_DIR/config/payByLink"
cp "$PAY_BY_LINK_CONFIG_DIR"/*.json "$STAGING_DIR/config/payByLink/"

echo "Creating archive: $ARCHIVE_NAME"

tar -czvf "$ARCHIVE_NAME" -C "$STAGING_DIR" .

echo "Cleaning up staging directory..."

echo "✅ Archive created successfully!"
echo "    -> $PROJECT_ROOT/$ARCHIVE_NAME"
