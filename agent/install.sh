#!/usr/bin/env bash
# NyanLike 节点一键对接（在节点服务器 root 下执行）
# curl -fsSL <面板地址>/agent/install.sh | bash -s -- --server <面板地址> --token <设备组密钥>
set -e

SERVER=""
TOKEN=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --server) SERVER="$2"; shift 2 ;;
    --token) TOKEN="$2"; shift 2 ;;
    *) shift ;;
  esac
done

if [[ -z "$SERVER" || -z "$TOKEN" ]]; then
  echo "用法: bash install.sh --server http://面板地址 --token 设备组密钥"
  exit 1
fi
SERVER="${SERVER%/}"

if ! command -v node >/dev/null 2>&1; then
  echo "未找到 node，请先安装 Node.js 18+（Debian/Ubuntu: curl -fsSL https://deb.nodesource.com/setup_18.x | bash - && apt install -y nodejs）"
  exit 1
fi
if [[ "$(id -u)" != "0" ]]; then
  echo "请用 root 执行（需要下发 iptables 规则）"
  exit 1
fi

mkdir -p /opt/nyanlike-agent
curl -fsSL "$SERVER/agent/agent.js" -o /opt/nyanlike-agent/agent.js

cat > /etc/systemd/system/nyanlike-agent.service <<EOF
[Unit]
Description=NyanLike Forward Agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=$(command -v node) /opt/nyanlike-agent/agent.js --server $SERVER --token $TOKEN
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now nyanlike-agent
sleep 1
systemctl --no-pager --full status nyanlike-agent | head -n 20 || true
echo "对接完成：节点已上线，规则会在 30 秒内自动下发。"
