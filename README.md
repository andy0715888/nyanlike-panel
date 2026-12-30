# NyanLike 转发面板

参考 NyanPass（nyanpass 20261218）的菜单与界面自建的端口转发面板，零依赖：

- 后端：Node 18+，内置 `http` + `node:sqlite`，**不需要 npm install**
- 前端：原生 JS（无构建），antd 风格，菜单/表格/弹窗按 nyaa 排布
- 节点：单个 `agent.js`，自动生成 iptables 转发、tc 限速、上报流量
- 支付：**暂未接入**，余额只通过「兑换码」或后台改余额到账

```
nyanlike-panel/
├─ server/server.js        主程序：建表、登录态、路由分发、静态文件
├─ server/auth-routes.js   登录/注册/游客信息/用户信息/改密/用户规则列表
├─ server/admin-routes.js  管理端全部接口
├─ server/user-routes.js   用户端规则、商城、订单、兑换、邀请
├─ server/agent-routes.js  节点 hello / config / report / heartbeat
├─ web/index.html          入口（依次加载 app.js → app2.js → admin.js → admin2.js）
├─ web/app.js              工具函数、菜单、登录/主页/个人中心
├─ web/app2.js             规则/商城/订单/节点页 + 建规则弹窗
├─ web/admin.js            管理端各页面
├─ web/admin2.js           管理端弹窗 + 事件处理 + 路由 + 启动
├─ web/style.css           antd 风格样式
├─ agent/agent.js          节点端（入口 DNAT + 出口中转 + tc 限速）
├─ agent/install.sh        节点一键接入
├─ deploy.sh               面板一键部署/升级（systemd）
└─ start.bat               本机 Windows 预览
```

## 一键安装（面板，任意 Linux VPS，root）

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/deploy.sh)
```

脚本会：检测/安装 Node 20 → 拉取源码到 `/opt/nyanlike-panel` → 写 `nyanlike-panel.service` → 启动。
默认端口 `8080`，换端口：`PORT=8443 bash <(curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/deploy.sh)`。

装完打开 `http://服务器IP:8080`，默认管理员 **admin / admin12345**（登录后先改密码）。

升级：**重跑同一条命令**即可；脚本会先备份 `server/data`，覆盖代码后再拷回，**数据库不会丢**。
旧库会自动补列迁移（`ensureColumn`），不用手动改表。

## 节点接入（A 入口机 / B 出口机 都要装）

面板 →「设备组管理」，每条设备组卡片上都有一条对接命令（带自己的密钥），root 执行：

```bash
curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/agent/install.sh \
  | bash -s -- --server http://面板IP:8080 --token 设备组密钥
```

脚本会自动装 curl / Node 20 / iptables，开 `ip_forward`，写 `nyanlike-agent.service`。

- **A 机**：绑「入口」类型设备组（可选直出 / 强制直出）
- **B 机**：绑「出口」类型设备组

用户建规则时选 A 入口 + B 出口，链路就是：

```
用户 → A:入口端口(DNAT) → B:中转端口(DNAT) → 目标 ip:port
```

- A 机把目标改写成 `B设备IP:中转端口`，自己限速
- B 机收到后 DNAT 到真实目标
- B 机离线时该规则进 `pending`，不下发脏规则，恢复后自动生效

## 限速（三级）

| 层级 | 位置 | 说明 |
| --- | --- | --- |
| 套餐 | 管理/套餐管理 → 限速 | 购买/续费时写进用户当前限速 |
| 账号 | 管理/用户管理 → 限速 | 单独改某个用户，覆盖套餐下发值 |
| 单条规则 | 转发规则弹窗 → 单条限速 | 留空跟随账号，填 0 为不限 |

生效优先级：**单条规则 > 账号 > 套餐**。节点侧 `tc htb` + `mangle CONNMARK` 按连接打标，`0` = 不限速。

## 功能对照

| NyanPass 菜单 | 本项目 | 说明 |
| --- | --- | --- |
| 主页 | 主页 | 站点名/版本/公告、流量进度条、账号摘要（含限速） |
| 个人中心 | 个人中心 | UID、到期、套餐、用户组、邀请码、改密、邀请记录 |
| 转发规则 | 转发规则 | 新建/编辑/删除/启停、排序、分组标签、批量启停·分组·删除、导出 CSV；A 入口 + B 出口 + 单条限速 |
| 商城 | 商城 | 套餐卡片购买（余额扣款，显示限速）、兑换码兑换 |
| 我的订单 | 我的订单 | 订单列表 |
| 节点状态 | 节点状态 | 设备组在线数、端口段、倍率、设备明细 |
| 仪表盘 | 管理/仪表盘 | 今日/昨日流量、充值、用户数、规则数、在线设备、今日排行 |
| 站点设置 | 管理/站点设置 | 站点名、公告、注册开关、仅邀请、计费模式、最低充值、面板地址 |
| 用户管理 | 管理/用户管理 | 分页搜索、增删改（过期/流量/用户组/规则数/限速/余额/备注/改密） |
| 用户组管理 | 管理/用户组管理 | 名称/排序/默认规则数/倍率 |
| 订单管理 | 管理/订单管理 | 全站订单分页 |
| 套餐管理 | 管理/套餐管理 | 日付/月付/一次性、用户组、流量、规则数、限速、价格、时长、隐藏 |
| 兑换码管理 | 管理/兑换码管理 | 批量生成（流量/天数/余额）、列表、删除 |
| 设备组管理 | 管理/设备组管理 | 入口(可选直出)/入口(强制直出)/出口、端口段、倍率、对接命令、重置密钥、在线状态 |
| 规则总览 | 管理/规则总览 | 全站规则一览 |
| 邀请记录 | 管理/邀请记录 | 邀请关系与奖励 |

## 计费口径

`计费字节 = (上行+下行) × 计费系数 × 节点倍率`

- 双向折半（近似单向）：0.5（默认）
- 仅取单向：0.5
- 双向全计：1.0

超出 `traffic_total` 后该用户所有规则置「超流量」并在节点侧撤销。

## Agent 行为

1. `POST agent/hello` 上报 token，按「token + 来源 IP」登记设备；
2. 每 30s 拉 `agent/config`：入口设备拿 `rules`（含 A→B 隧道目标与限速值），出口设备拿 `relays`（本机组中转规则）；
3. 入口 `/` 出口都用 `nat PREROUTING → NYF_<id> / NYR_<id>` 做 DNAT；
4. 限速：`mangle PREROUTING` 先 `CONNMARK --restore-mark`、再按目标端口 `CONNMARK --set-mark`，`POSTROUTING` 再 restore 给包打标，`tc htb` 用 `fw` 过滤器分流；`htb` 带 default 9999 类，**不会因为限速把未分类流量（包括 SSH）限速/丢掉**；
5. 每 15s 读 `iptables -v -x -L NYF_<id>` 上报 `agent/report`，服务端折算计费后累加；
6. 规则删除/暂停后下一轮自动清链，进程退出（SIGINT）时清空自己的链。

调试：`--dry-run` 只打印命令（不落盘）；`--simulate` 用假流量跑通面板；`--interval 5` 改轮询秒数。

## 接口速查（`/api/v1`）

- 公共：`GET guest/site_info`、`POST auth/login`、`POST auth/register`、`POST auth/logout`
- 用户：`GET user/info`、`POST user/password`、`GET/POST user/rules`、`PUT/DELETE user/rules/:id`、`POST user/rules/batch`、`POST user/rules/sort`、`GET user/rules/export`、`GET shop/packages`、`POST shop/buy`、`POST user/redeem`、`GET user/orders`、`GET nodes`
- 管理：`admin/dashboard`、`admin/site`、`admin/users`、`admin/users/:id`、`admin/groups`、`admin/packages`、`admin/orders`、`admin/redeem`、`admin/devices`、`admin/devices/groups`、`admin/devices/groups/:id/token`、`admin/rules`、`admin/invites`
- 节点：`POST agent/hello`、`GET agent/config`、`POST agent/report`、`POST agent/heartbeat`

## 已知限制 / 生产建议

1. 只做了端口转发（TCP/UDP DNAT），不做进程级限速、不做 UDP 伪造防护；
2. 网关机默认放 MASQUERADE + FORWARD，建议自己再叠一层防火墙白名单；
3. **改默认管理员密码**；面板前挂 Nginx + HTTPS，「站点设置 → 面板对外地址」填 HTTPS 域名（否则对接命令会是内网地址）；
4. 设备组密钥等于转发权限，面板端口不要裸暴露公网；
5. 定期备份 `server/data/panel.db`；
6. 节点机需 root；容器化环境（LXC/OpenVZ）若没有 `CAP_NET_ADMIN`，iptables/tc 会失败。
