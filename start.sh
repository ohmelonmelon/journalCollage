#!/bin/bash
set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}=== Techo Collager 手账拼贴工具 ===${NC}"

if ! command -v node &> /dev/null; then
    echo "Error: Node.js not found. Please install from https://nodejs.org/ (v18+)"
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing dependencies (first run)...${NC}"
    npm install
    echo -e "${GREEN}Done.${NC}"
fi

# Open browser after server is ready (macOS / Linux / WSL)
(sleep 2 && open "http://localhost:3000" 2>/dev/null \
  || xdg-open "http://localhost:3000" 2>/dev/null \
  || start "http://localhost:3000" 2>/dev/null) &

echo -e "${GREEN}Starting at http://localhost:3000 — Press Ctrl+C to stop.${NC}"
npm run dev
