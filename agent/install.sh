#!/usr/bin/env bash
# NyanLike 节点一键对接（在节点服务器 root 下执行）
# curl -fsSL <面板地址>/agent/install.sh | bash -s -- --server <面板地址> --token <设备组密钥>
set -e

SERVER=""
TOKEN=""
INTERVAL="2"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --server) SERVER="$2"; shift 2 ;;
    --token) TOKEN="$2"; shift 2 ;;
    --interval) INTERVAL="$2"; shift 2 ;;
    *) shift ;;
  esac
done

if [[ -z "$SERVER" || -z "$TOKEN" ]]; then
  echo "用法: bash install.sh --server http://面板地址:8080 --token 设备组密钥 [--interval 2]"
  exit 1
fi
SERVER="${SERVER%/}"

if [[ "$(id -u)" != "0" ]]; then
  echo "请用 root 执行（需要下发 iptables 规则）"
  exit 1
fi

# ---------- 依赖：curl / node ----------
if ! command -v curl >/dev/null 2>&1; then
  echo "[+] 安装 curl"
  if command -v apt-get >/dev/null 2>&1; then apt-get update -y >/dev/null 2>&1 || true; apt-get install -y curl ca-certificates >/dev/null 2>&1 || true; fi
  if command -v dnf >/dev/null 2>&1; then dnf install -y curl >/dev/null 2>&1 || true; fi
  if command -v yum >/dev/null 2>&1; then yum install -y curl >/dev/null 2>&1 || true; fi
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[+] 未检测到 Node.js，自动安装 20.x"
  if command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - >/dev/null 2>&1 || true
    apt-get install -y nodejs >/dev/null 2>&1 || true
  elif command -v dnf >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_20.x | bash - >/dev/null 2>&1 || true
    dnf install -y nodejs >/dev/null 2>&1 || true
  elif command -v yum >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_20.x | bash - >/dev/null 2>&1 || true
    yum install -y nodejs >/dev/null 2>&1 || true
  fi
fi
if ! command -v node >/dev/null 2>&1; then
  # apt/dnf 装不上（常见于依赖损坏的机器）时，直接用官方预编译包，不碰系统包管理器
  echo "[+] 改用官方预编译包安装 Node.js（跳过 apt）"
  case "$(uname -m)" in
    x86_64|amd64) NODEARCH=linux-x64 ;;
    aarch64|arm64) NODEARCH=linux-arm64 ;;
    armv7l) NODEARCH=linux-armv7l ;;
    *) NODEARCH="" ;;
  esac
  if [[ -n "$NODEARCH" ]]; then
    NODEVER=v20.18.1
    mkdir -p /opt/nyanlike-agent/node
    if curl -fsSL "https://npmmirror.com/mirrors/node/$NODEVER/node-$NODEVER-$NODEARCH.tar.gz" -o /tmp/node.tar.gz \
      || curl -fsSL "https://nodejs.org/dist/$NODEVER/node-$NODEVER-$NODEARCH.tar.gz" -o /tmp/node.tar.gz; then
      tar -xzf /tmp/node.tar.gz -C /opt/nyanlike-agent/node --strip-components=1 || true
      export PATH="/opt/nyanlike-agent/node/bin:$PATH"
    fi
  fi
fi
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 安装失败，请手动安装 18+ 后重跑"
  exit 1
fi

# iptables 是转发必需组件
if ! command -v iptables >/dev/null 2>&1; then
  echo "[+] 安装 iptables"
  if command -v apt-get >/dev/null 2>&1; then apt-get install -y iptables >/dev/null 2>&1 || true; fi
  if command -v dnf >/dev/null 2>&1; then dnf install -y iptables >/dev/null 2>&1 || true; fi
  if command -v yum >/dev/null 2>&1; then yum install -y iptables >/dev/null 2>&1 || true; fi
fi

mkdir -p /opt/nyanlike-agent
curl -fsSL "$SERVER/agent/agent.js" -o /opt/nyanlike-agent/agent.js
curl -fsSL "$SERVER/agent/tunnel.js" -o /opt/nyanlike-agent/tunnel.js
curl -fsSL "$SERVER/agent/tunneld.js" -o /opt/nyanlike-agent/tunneld.js

# TLS 隧道需要 openssl 生成自签证书
if ! command -v openssl >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1; then apt-get install -y openssl >/dev/null 2>&1 || true; fi
  if command -v dnf >/dev/null 2>&1; then dnf install -y openssl >/dev/null 2>&1 || true; fi
  if command -v yum >/dev/null 2>&1; then yum install -y openssl >/dev/null 2>&1 || true; fi
fi

echo "[+] 开放内核转发"
sysctl -w net.ipv4.ip_forward=1 >/dev/null 2>&1 || true
sed -i '/^#*net.ipv4.ip_forward/d' /etc/sysctl.conf 2>/dev/null || true
echo 'net.ipv4.ip_forward=1' >> /etc/sysctl.conf 2>/dev/null || true

cat > /etc/systemd/system/nyanlike-agent.service <<EOF
[Unit]
Description=NyanLike Forward Agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=$(command -v node) /opt/nyanlike-agent/agent.js --server $SERVER --token $TOKEN --interval $INTERVAL
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/systemd/system/nyanlike-tunnel.service <<EOF
[Unit]
Description=NyanLike Tunnel Daemon (A+B)
After=network-online.target nyanlike-agent.service
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/opt/nyanlike-agent
ExecStart=$(command -v node) /opt/nyanlike-agent/tunneld.js --server $SERVER --token $TOKEN --interval 5
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now nyanlike-agent >/dev/null 2>&1 || systemctl restart nyanlike-agent
systemctl enable --now nyanlike-tunnel >/dev/null 2>&1 || systemctl restart nyanlike-tunnel
sleep 1
systemctl --no-pager --full status nyanlike-agent | head -n 12 || true
systemctl --no-pager --full status nyanlike-tunnel | head -n 12 || true
echo "对接完成：节点约 2 秒一次上报状态，规则由面板自动下发（直出走 agent，隧道走 tunneld）。"
