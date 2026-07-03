#!/bin/bash
set -e

# 定位到脚本所在的项目目录（macOS 替身也能正确解析）
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}=== Techo Collager 手账拼贴工具 ===${NC}"

if ! command -v node &> /dev/null; then
    echo "Error: 未检测到 Node.js，请先从 https://nodejs.org/ 安装（v18 以上）"
    read -p "按回车键退出..."
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}首次运行，正在安装依赖...${NC}"
    npm install
    echo -e "${GREEN}安装完成。${NC}"
fi

(sleep 2 && open "http://localhost:3000") &

echo -e "${GREEN}已启动 → http://localhost:3000${NC}"
echo "关闭此窗口或按 Ctrl+C 可停止服务。"
npm run dev
