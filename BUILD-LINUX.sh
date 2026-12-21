#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

echo "========================================================"
echo "  ChurchFlow AI v2.0 - Linux Desktop App Builder"
echo "========================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 20+ is required. Install Node 20 from https://nodejs.org/"
  exit 1
fi

echo "[1/3] Installing packages..."
npm install

echo "[2/3] Building frontend + Linux .AppImage and .deb packages..."
npm run desktop:linux

echo ""
echo "[3/3] SUCCESS! Find your .AppImage and .deb packages in: $(pwd)/release-installers/"
