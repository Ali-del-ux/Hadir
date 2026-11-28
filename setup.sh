#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Hadir (حاضر) - Cross-Device Clone & Setup Script (macOS / Linux)
# ==============================================================================

REPO_URL="https://github.com/Ali-del-ux/Hadir.git"
REPO_DIR="Hadir"

echo "=========================================="
echo "  Hadir LMS - Auto Setup (macOS / Linux)  "
echo "=========================================="

# 1. Check prerequisites
for cmd in git node npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] '$cmd' is not installed. Please install Node.js (v18+) and Git first."
    exit 1
  fi
done

echo "[OK] Node.js: $(node -v) | npm: $(npm -v)"

# 2. Clone repository if not already inside it
if [ ! -f "Backend/package.json" ] || [ ! -f "eduflow-portal-main/package.json" ]; then
  if [ ! -d "$REPO_DIR" ]; then
    echo "[INFO] Cloning repository from $REPO_URL ..."
    git clone "$REPO_URL" "$REPO_DIR"
  else
    echo "[INFO] Directory '$REPO_DIR' already exists. Pulling latest changes..."
    git -C "$REPO_DIR" pull --ff-only || true
  fi
  cd "$REPO_DIR"
else
  echo "[OK] Running inside existing Hadir repository."
fi

# 3. Install Frontend dependencies
echo ""
echo "[1/3] Installing Frontend dependencies (eduflow-portal-main)..."
(cd eduflow-portal-main && npm install)

# 4. Install Backend dependencies
echo ""
echo "[2/3] Installing Backend dependencies (Backend)..."
(cd Backend && npm install)

# 5. Install ReportsService dependencies (if present)
if [ -f "ReportsService/package.json" ]; then
  echo ""
  echo "[3/3] Installing ReportsService dependencies..."
  (cd ReportsService && npm install)
fi

# 6. Setup Backend/.env if missing
if [ ! -f "Backend/.env" ] && [ -f "Backend/.env.example" ]; then
  echo ""
  echo "[INFO] Creating Backend/.env from Backend/.env.example..."
  cp Backend/.env.example Backend/.env
  JWT_SEC=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  JWT_REF=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  node -e "
    const fs = require('fs');
    let env = fs.readFileSync('Backend/.env', 'utf8');
    env = env.replace('http://localhost:5173', 'http://localhost:8091');
    env = env.replace('your_secure_random_string_of_at_least_32_characters_here', '$JWT_SEC');
    env = env.replace('your_secure_random_refresh_secret_at_least_32_chars_here', '$JWT_REF');
    fs.writeFileSync('Backend/.env', env);
  "
  echo "[OK] Backend/.env created with generated JWT secrets."
fi

echo ""
echo "=========================================="
echo "  Setup Complete!                         "
echo "=========================================="
echo "To start the Frontend (Demo & Mock Server):"
echo "  cd eduflow-portal-main && npm run dev"
echo "  -> Open http://localhost:8091"
echo ""
echo "To start the Backend API (requires MySQL configured in Backend/.env):"
echo "  cd Backend && npm run dev"
echo "  -> Running on http://localhost:3000"
echo "=========================================="
