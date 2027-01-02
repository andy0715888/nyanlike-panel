#!/usr/bin/env bash
# NyanLike 节点端一键对接（root 执行）
#   一键：  bash <(curl -fLSs http://面板地址:8080/agent/install.sh) -t 设备组密钥 -u http://面板地址:8080
#   兼容：  curl -fsSL http://面板地址:8080/agent/install.sh | bash -s -- --token 设备组密钥 --server http://面板地址:8080
# 参数：-t/--token 设备组密钥  -u/-s/--server 面板地址  -i/--interval 上报间隔(默认2)  -n/--name 服务名(默认 nyanlike-agent)  -y 静默
set -e

SERVER=""
TOKEN=""
INTERVAL="2"
NAME=""
QUIET=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    -t|--token) TOKEN="${2:-}"; shift 2 || shift ;;
    -u|--server|-s) SERVER="${2:-}"; shift 2 || shift ;;
    -i|--interval) INTERVAL="${2:-}"; shift 2 || shift ;;
    -n|--name) NAME="${2:-}"; shift 2 || shift ;;
    -y|--yes) QUIET="1"; shift ;;
    *) shift ;;
  esac
done

[[ -z "$TOKEN" && -n "$NYANLIKE_TOKEN" ]] && TOKEN="$NYANLIKE_TOKEN"
[[ -z "$SERVER" && -n "$NYANLIKE_SERVER" ]] && SERVER="$NYANLIKE_SERVER"
SERVER="${SERVER%/}"

if [[ -z "$SERVER" || -z "$TOKEN" ]]; then
  echo "用法: bash <(curl -fLSs http://面板地址:8080/agent/install.sh) -t 设备组密钥 -u http://面板地址:8080"
  exit 1
fi

if [[ "$(id -u)" != "0" ]]; then
  echo "请用 root 执行（需要下发 iptables 规则、写 systemd 服务）"
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "[nyanlike] 未检测到 curl，尝试安装"
  if command -v apt-get >/dev/null 2>&1; then apt-get update -y >/dev/null 2>&1 || true; apt-get install -y curl ca-certificates >/dev/null 2>&1 || true; fi
  if command -v dnf >/dev/null 2>&1; then dnf install -y curl ca-certificates >/dev/null 2>&1 || true; fi
  if command -v yum >/dev/null 2>&1; then yum install -y curl ca-certificates >/dev/null 2>&1 || true; fi
fi
if ! command -v curl >/dev/null 2>&1; then
  echo "[nyanlike] 缺少 curl，请先安装 curl 再重跑"
  exit 1
fi

echo "[nyanlike] 正在检测机器网络，最慢可能需要等待 10 秒..."
if ! curl -fsS -m 12 "$SERVER/agent/agent.js" -o /dev/null 2>/dev/null; then
  echo "[nyanlike] 无法访问面板 $SERVER ，请检查地址、端口、防火墙"
  exit 1
fi
CODE="$(curl -s -o /dev/null -w '%{http_code}' -m 12 "$SERVER/api/v1/client/config_v2?token=$TOKEN" 2>/dev/null || echo 000)"
if [[ "$CODE" == "401" || "$CODE" == "403" ]]; then
  echo "[nyanlike] 设备组密钥无效（$TOKEN），请到面板「设备组管理 → 对接」重新复制安装命令"
  exit 1
fi

# ---------- Node.js ----------
NODEVER=v20.18.1
NODE_BASE="https://nodejs.org/dist"
if curl -fsSI -m 6 "https://npmmirror.com/mirrors/node/$NODEVER/SHASUMS256.txt" >/dev/null 2>&1; then
  NODE_BASE="https://npmmirror.com/mirrors/node"
  echo "[nyanlike] 下载源：npmmirror 镜像"
else
  echo "[nyanlike] 下载源：nodejs.org 官方"
fi

need_node=1
if command -v node >/dev/null 2>&1; then
  MAJ="$(node -v 2>/dev/null | sed 's/^v//' | cut -d. -f1)"
  if [[ "$MAJ" =~ ^[0-9]+$ ]] && [[ "$MAJ" -ge 18 ]]; then
    need_node=0
    echo "[nyanlike] 系统已有 Node.js $(node -v)，直接使用"
  fi
fi

if [[ -z "$NAME" && "$QUIET" != "1" && -t 0 ]]; then
  printf "请输入服务名 [默认 nyanlike-agent] : "
  read -r IN_NAME || true
  NAME="${IN_NAME:-}"
fi
NAME="${NAME:-nyanlike-agent}"
NAME="$(printf '%s' "$NAME" | tr -cd 'a-zA-Z0-9_.-')"
[[ -z "$NAME" ]] && NAME="nyanlike-agent"

DIR="/opt/$NAME"
mkdir -p "$DIR"

if [[ "$need_node" == "1" ]]; then
  case "$(uname -m)" in
    x86_64|amd64) NODEARCH=linux-x64 ;;
    aarch64|arm64) NODEARCH=linux-arm64 ;;
    armv7l) NODEARCH=linux-armv7l ;;
    *) NODEARCH="" ;;
  esac
  if [[ -z "$NODEARCH" ]]; then
    echo "[nyanlike] 不支持的架构 $(uname -m)，请手动安装 Node.js 18+ 后重跑"
    exit 1
  fi
  echo "[nyanlike] 正在下载 Node.js $NODEVER ($NODEARCH)"
  ok=""
  if curl -fL --retry 2 -m 180 "$NODE_BASE/$NODEVER/node-$NODEVER-$NODEARCH.tar.gz" -o /tmp/nyanlike-node.tar.gz >/dev/null 2>&1; then ok="1"; fi
  if [[ -z "$ok" ]]; then
    ALT="https://nodejs.org/dist"
    [[ "$NODE_BASE" == *nodejs.org* ]] && ALT="https://npmmirror.com/mirrors/node"
    if curl -fL --retry 2 -m 180 "$ALT/$NODEVER/node-$NODEVER-$NODEARCH.tar.gz" -o /tmp/nyanlike-node.tar.gz >/dev/null 2>&1; then ok="1"; fi
  fi
  if [[ -z "$ok" ]]; then
    echo "[nyanlike] Node.js 下载失败，请手动安装 18+ 后重跑"
    exit 1
  fi
  mkdir -p "$DIR/node"
  tar -xzf /tmp/nyanlike-node.tar.gz -C "$DIR/node" --strip-components=1
  rm -f /tmp/nyanlike-node.tar.gz
  NODE_BIN="$DIR/node/bin/node"
else
  NODE_BIN="$(command -v node)"
fi
if [[ ! -x "$NODE_BIN" ]]; then
  echo "[nyanlike] Node.js 不可用（$NODE_BIN），安装中止"
  exit 1
fi
export PATH="$(dirname "$NODE_BIN"):$PATH"

# ---------- 依赖组件 ----------
for pkg in iptables openssl; do
  if ! command -v "$pkg" >/dev/null 2>&1; then
    echo "[nyanlike] 正在安装 $pkg"
    if command -v apt-get >/dev/null 2>&1; then apt-get install -y "$pkg" >/dev/null 2>&1 || true; fi
    if command -v dnf >/dev/null 2>&1; then dnf install -y "$pkg" >/dev/null 2>&1 || true; fi
    if command -v yum >/dev/null 2>&1; then yum install -y "$pkg" >/dev/null 2>&1 || true; fi
  fi
done

# ---------- 拉取节点程序 ----------
echo "[nyanlike] 正在下载节点程序"
curl -fsSL "$SERVER/agent/agent.js" -o "$DIR/agent.js"
curl -fsSL "$SERVER/agent/tunnel.js" -o "$DIR/tunnel.js"
curl -fsSL "$SERVER/agent/tunneld.js" -o "$DIR/tunneld.js"

if [[ "$NAME" != "nyanlike-agent" ]]; then
  ln -sfn "$DIR" /opt/nyanlike-agent
fi

# ---------- 内核参数 ----------
echo "[nyanlike] 正在开启转发与 BBR"
sysctl -w net.ipv4.ip_forward=1 >/dev/null 2>&1 || true
sed -i '/^#*net.ipv4.ip_forward/d' /etc/sysctl.conf 2>/dev/null || true
echo 'net.ipv4.ip_forward=1' >> /etc/sysctl.conf 2>/dev/null || true
sed -i '/^#*net.core.default_qdisc/d;/^#*net.ipv4.tcp_congestion_control/d' /etc/sysctl.conf 2>/dev/null || true
echo 'net.core.default_qdisc=fq' >> /etc/sysctl.conf 2>/dev/null || true
echo 'net.ipv4.tcp_congestion_control=bbr' >> /etc/sysctl.conf 2>/dev/null || true
sysctl -p >/dev/null 2>&1 || true

# ---------- systemd ----------
cat > "/etc/systemd/system/$NAME.service" <<EOF
[Unit]
Description=NyanLike Forward Agent ($NAME)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$DIR
ExecStart=$NODE_BIN $DIR/agent.js --server $SERVER --token $TOKEN --interval $INTERVAL
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

cat > "/etc/systemd/system/$NAME-tunnel.service" <<EOF
[Unit]
Description=NyanLike Tunnel Daemon ($NAME)
After=network-online.target $NAME.service
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$DIR
ExecStart=$NODE_BIN $DIR/tunneld.js --server $SERVER --token $TOKEN --interval 5
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

cat > "/opt/$NAME.uninstall.sh" <<EOF
#!/usr/bin/env bash
systemctl disable --now $NAME >/dev/null 2>&1 || true
systemctl disable --now $NAME-tunnel >/dev/null 2>&1 || true
rm -f /etc/systemd/system/$NAME.service /etc/systemd/system/$NAME-tunnel.service
[[ "$NAME" != "nyanlike-agent" ]] && rm -f /opt/nyanlike-agent
rm -rf $DIR
rm -f /opt/$NAME.uninstall.sh
systemctl daemon-reload
echo "已卸载 NyanLike 节点（$NAME）"
EOF
chmod +x "/opt/$NAME.uninstall.sh"

systemctl daemon-reload
systemctl enable --now "$NAME" >/dev/null 2>&1 || systemctl restart "$NAME" || true
systemctl enable --now "$NAME-tunnel" >/dev/null 2>&1 || systemctl restart "$NAME-tunnel" || true
sleep 1

echo ""
echo "安装成功"
echo "服务名：$NAME（上报间隔 ${INTERVAL}s，约 5~10 秒后可在面板「设备组管理」看到该节点在线）"
echo "tcp_congestion_control:  $(sysctl -n net.ipv4.tcp_congestion_control 2>/dev/null || echo unknown)"
echo ""
echo "如需卸载，请运行以下命令："
echo "rm -f /etc/systemd/system/$NAME.service /etc/systemd/system/$NAME-tunnel.service ; rm -rf $DIR ; systemctl disable --now $NAME $NAME-tunnel"
echo "或者："
echo "bash /opt/$NAME.uninstall.sh"
