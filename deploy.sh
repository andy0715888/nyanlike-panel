#!/usr/bin/env bash
# NyanLike 转发面板 一键安装（Debian/Ubuntu/CentOS 均可）
# 用法: bash <(curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/deploy.sh)
set -e

REPO="${REPO:-andy0715888/nyanlike-panel}"
PORT="${PORT:-8080}"
ROOT="${ROOT:-/opt/nyanlike-panel}"

info() { echo -e "\033[32m[+]\033[0m $*"; }
warn() { echo -e "\033[33m[!]\033[0m $*"; }

if [[ "$(id -u)" != "0" ]]; then
  warn "建议用 root 执行（需要写 systemd 服务）；当前非 root 将继续尝试安装"
fi

info "检查 Node.js"
if ! command -v node >/dev/null 2>&1; then
  info "未检测到 Node.js，尝试自动安装 20.x"
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -y >/dev/null 2>&1 || true
    apt-get install -y curl ca-certificates >/dev/null 2>&1 || true
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - >/dev/null 2>&1
    apt-get install -y nodejs >/dev/null 2>&1
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y nodejs >/dev/null 2>&1 || true
  elif command -v yum >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_20.x | bash - >/dev/null 2>&1
    yum install -y nodejs >/dev/null 2>&1
  fi
fi
if ! command -v node >/dev/null 2>&1; then
  warn "Node.js 安装失败，请手动安装 18+ 后重跑本脚本"
  exit 1
fi
info "Node 版本: $(node -v)"

info "下载面板源码 $REPO"
TMP=$(mktemp -d)
curl -fsSL "https://github.com/${REPO}/archive/refs/heads/main.tar.gz" -o "$TMP/panel.tar.gz"
tar -xzf "$TMP/panel.tar.gz" -C "$TMP"
SRC=$(find "$TMP" -maxdepth 1 -type d -name '*-main' | head -n1)
mkdir -p "$ROOT"
rm -rf "$ROOT/server" "$ROOT/web" "$ROOT/agent"
cp -r "$SRC/server" "$SRC/web" "$SRC/agent" "$ROOT/"
cp "$SRC/deploy.sh" "$ROOT/deploy.sh" 2>/dev/null || true
cp "$SRC/README.md" "$ROOT/README.md" 2>/dev/null || true

info "写入 systemd 服务"
cat > /etc/systemd/system/nyanlike-panel.service <<EOF
[Unit]
Description=NyanLike Forward Panel
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$ROOT
Environment=PORT=$PORT
ExecStart=$(command -v node) $ROOT/server/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable nyanlike-panel >/dev/null 2>&1 || true
systemctl restart nyanlike-panel
sleep 2

IP=$(hostname -I 2>/dev/null | awk '{print $1}')
info "安装完成"
echo "  面板地址: http://${IP:-127.0.0.1}:${PORT}"
echo "  默认管理员: admin / admin12345  （登录后立刻改密码）"
echo "  查看日志: journalctl -u nyanlike-panel -f"
echo "  目录: $ROOT   数据库: $ROOT/server/data/panel.db"
