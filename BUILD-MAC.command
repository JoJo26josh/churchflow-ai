#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

echo "========================================================"
echo "  ChurchFlow AI v2.0 - macOS Desktop App Builder"
echo "========================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 20+ is required. Install from https://nodejs.org/"
  exit 1
fi

echo "[1/3] Installing packages..."
npm install

echo "[2/3] Building frontend + macOS DMG (Apple Silicon & Intel)..."
npm run desktop:mac

echo ""
echo "[3/3] SUCCESS! Find your .dmg installers in: $(pwd)/release-installers/"
open release-installers 2>/dev/null || true
