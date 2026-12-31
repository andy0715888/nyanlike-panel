#!/usr/bin/env bash
# NyanLike 转发面板 一键安装 / 升级（Debian / Ubuntu / CentOS / Rocky 均可）
# 安装：bash <(curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/deploy.sh)
# 指定端口：PORT=8080 bash deploy.sh   指定目录：ROOT=/opt/nyanlike-panel bash deploy.sh
set -e

REPO="${REPO:-andy0715888/nyanlike-panel}"
PORT="${PORT:-8080}"
ROOT="${ROOT:-/opt/nyanlike-panel}"

info() { echo -e "\033[32m[+]\033[0m $*"; }
warn() { echo -e "\033[33m[!]\033[0m $*"; }

if [[ "$(id -u)" != "0" ]]; then
  warn "建议用 root 执行（需要写 systemd 服务）；当前非 root 将继续尝试安装"
fi

# ---------- 依赖 ----------
if ! command -v curl >/dev/null 2>&1 || ! command -v tar >/dev/null 2>&1; then
  info "安装基础依赖 curl / tar"
  if command -v apt-get >/dev/null 2>&1; then apt-get update -y >/dev/null 2>&1 || true; apt-get install -y curl tar ca-certificates >/dev/null 2>&1 || true; fi
  if command -v dnf >/dev/null 2>&1; then dnf install -y curl tar >/dev/null 2>&1 || true; fi
  if command -v yum >/dev/null 2>&1; then yum install -y curl tar >/dev/null 2>&1 || true; fi
fi

if ! command -v node >/dev/null 2>&1; then
  info "未检测到 Node.js，自动安装 22.x（面板使用 node:sqlite，需要 22.5+）"
  if command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1 || true
    apt-get install -y nodejs >/dev/null 2>&1 || true
  elif command -v dnf >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_22.x | bash - >/dev/null 2>&1 || true
    dnf install -y nodejs >/dev/null 2>&1 || true
  elif command -v yum >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_22.x | bash - >/dev/null 2>&1 || true
    yum install -y nodejs >/dev/null 2>&1 || true
  fi
fi
if ! command -v node >/dev/null 2>&1; then
  warn "Node.js 安装失败，请手动安装 22+ 后重跑本脚本"
  exit 1
fi
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [[ "${NODE_MAJOR:-0}" -lt 22 ]]; then
  warn "当前 Node 版本 $(node -v) 过低，面板需要 22.5+（node:sqlite）；正在升级"
  if command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1 || true
    apt-get install -y nodejs >/dev/null 2>&1 || true
  elif command -v dnf >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_22.x | bash - >/dev/null 2>&1 || true
    dnf install -y nodejs >/dev/null 2>&1 || true
  elif command -v yum >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_22.x | bash - >/dev/null 2>&1 || true
    yum install -y nodejs >/dev/null 2>&1 || true
  fi
fi
info "Node 版本: $(node -v)"

# ---------- 下载源码 ----------
info "下载面板源码 $REPO"
TMP=$(mktemp -d)
# 用最新 commit 的 SHA 下载，避免 CDN 缓存到旧源码
SHA=$(curl -fsSL "https://api.github.com/repos/${REPO}/commits/main" 2>/dev/null | grep -m1 '"sha"' | sed -E 's/.*"sha" *: *"([0-9a-f]{40})".*/\1/' || true)
if [[ -n "$SHA" ]]; then
  info "目标版本 ${SHA:0:7}"
  curl -fsSL "https://github.com/${REPO}/archive/${SHA}.tar.gz" -o "$TMP/panel.tar.gz"
else
  warn "取不到最新版本号，回退到 main 分支"
  curl -fsSL "https://github.com/${REPO}/archive/refs/heads/main.tar.gz" -o "$TMP/panel.tar.gz"
fi
tar -xzf "$TMP/panel.tar.gz" -C "$TMP"
SRCBIN=$(find "$TMP" -maxdepth 3 -type d -name server | head -n1)
SRC=""
if [[ -n "$SRCBIN" ]]; then SRC=$(dirname "$SRCBIN"); fi
if [[ -z "$SRC" || ! -d "$SRC/web" ]]; then warn "源码包解压失败"; exit 1; fi

# ---------- 保留数据库（升级不丢数据） ----------
mkdir -p "$ROOT"
if [[ -d "$ROOT/server/data" ]]; then
  info "备份旧数据库，升级不会丢失用户数据"
  mkdir -p "$TMP/db-backup"
  cp -a "$ROOT/server/data/." "$TMP/db-backup/" 2>/dev/null || true
fi
rm -rf "$ROOT/server" "$ROOT/web" "$ROOT/agent" "$ROOT/tools"
cp -r "$SRC/server" "$SRC/web" "$SRC/agent" "$ROOT/"
cp -r "$SRC/tools" "$ROOT/" 2>/dev/null || true
cp "$SRC/web/tz2.html" "$ROOT/tz2.html" 2>/dev/null || true
# 旧版节点状态页：仓库没有 tz.html 时由 tz2.html 生成（无 WebSocket 推送，5 秒轮询，隐藏分组筛选）
if [[ -f "$SRC/web/tz.html" ]]; then
  cp "$SRC/web/tz.html" "$ROOT/web/tz.html"
else
  sed -e 's|<title>节点状态 - NyanLike 转发面板</title>|<title>节点状态 (旧) - NyanLike 转发面板</title>|' \
      -e '/^  connectWs();$/d' \
      -e 's|  }, 2000);|  }, 5000);|' \
      -e 's|<div class="card filter" id="filter">|<div class="card filter" id="filter" style="display:none">|' \
      "$SRC/web/tz2.html" > "$ROOT/web/tz.html"
fi
cp "$ROOT/web/tz.html" "$ROOT/tz.html" 2>/dev/null || true
cp "$SRC/deploy.sh" "$ROOT/deploy.sh" 2>/dev/null || true
cp "$SRC/README.md" "$ROOT/README.md" 2>/dev/null || true
if [[ -d "$TMP/db-backup" ]]; then
  mkdir -p "$ROOT/server/data"
  cp -a "$TMP/db-backup/." "$ROOT/server/data/" 2>/dev/null || true
  rm -rf "$TMP/db-backup"
fi
rm -rf "$TMP"

# ---------- systemd ----------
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
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable nyanlike-panel >/dev/null 2>&1 || true
systemctl restart nyanlike-panel
sleep 2

IP=$(hostname -I 2>/dev/null | awk '{print $1}')
info "完成"
echo "  面板地址: http://${IP:-127.0.0.1}:${PORT}"
echo "  默认管理员: admin / admin12345  （登录后立刻改密码）"
echo "  查看日志: journalctl -u nyanlike-panel -f"
echo "  目录: $ROOT   数据库: $ROOT/server/data/panel.db"
echo "  重新执行本命令即为升级（会保留数据库）"
