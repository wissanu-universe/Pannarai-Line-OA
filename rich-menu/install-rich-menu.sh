#!/usr/bin/env bash
# Installs the Pannarai Clinic rich menu on LINE.
#
# Prerequisites:
#   - LINE_CHANNEL_ACCESS_TOKEN set in the environment
#   - menu.jpg in this folder: 2500x1686px JPEG (LINE does not accept PNG
#     transparency), designed to match the 5 tap zones in menu.json
#   - curl and jq installed
set -euo pipefail

if [ -z "${LINE_CHANNEL_ACCESS_TOKEN:-}" ]; then
  echo "Error: LINE_CHANNEL_ACCESS_TOKEN is not set" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IMAGE_PATH="$SCRIPT_DIR/menu.jpg"

if [ ! -f "$IMAGE_PATH" ]; then
  echo "Error: $IMAGE_PATH not found — export your rich menu design as menu.jpg first" >&2
  exit 1
fi

TOKEN="$LINE_CHANNEL_ACCESS_TOKEN"

echo "1. Creating rich menu..."
MENU_ID=$(curl -sf -X POST https://api.line.me/v2/bot/richmenu \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @"$SCRIPT_DIR/menu.json" | jq -r '.richMenuId')

if [ -z "$MENU_ID" ] || [ "$MENU_ID" = "null" ]; then
  echo "Error: failed to create rich menu" >&2
  exit 1
fi
echo "   richMenuId: $MENU_ID"

echo "2. Uploading image..."
curl -sf -X POST "https://api-data.line.me/v2/bot/richmenu/$MENU_ID/content" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: image/jpeg" \
  --data-binary @"$IMAGE_PATH"

echo "3. Setting as default for all users..."
curl -sf -X POST "https://api.line.me/v2/bot/user/all/richmenu/$MENU_ID" \
  -H "Authorization: Bearer $TOKEN"

echo "Rich menu installed: $MENU_ID"
