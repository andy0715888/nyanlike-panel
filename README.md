# NyanLike 转发面板

参考 NyanPass（nyanpass 20261218）界面与菜单结构自建的端口转发面板，零依赖：

- 后端：Node 18+，内置 `http` + `node:sqlite`，**不需要 npm install**
- 前端：原生 JS（无构建），antd 风格，菜单/表格/弹窗按 nyaa 排布
- 节点：单个 `agent.js`，自动生成 iptables 转发、上报流量、按规则下发限速
- 支付：**暂未接入**，余额只通过「兑换码」或后台改余额到账

```
forward-panel/
├─ server/server.js     后端 + 建表/迁移 + 接口
├─ web/                 前端 index.html / style.css / app.js
├─ agent/agent.js       节点端（入口 DNAT + 出口中转 + tc 限速）
├─ agent/install.sh     节点一键接入
├─ deploy.sh            面板一键部署（systemd）
└─ start.bat            本机预览
```

## 一键安装（面板，任意 Linux VPS，root）

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/deploy.sh)
```

脚本会：检测/安装 Node 20 → 拉取源码到 `/opt/nyanlike-panel` → 写 `nyanlike-panel.service` → 启动。
默认端口 `8080`，想换端口：`PORT=8443 bash <(curl -fsSL .../deploy.sh)`。

装完打开 `http://服务器IP:8080`，默认管理员 **admin / admin12345**（登录后先改密码）。

升级（同一命令，覆盖 server/web 代码，不动数据库）：

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/deploy.sh)
```

老库会自动补列迁移（`ensureColumn`），不用手动改表。

## 节点接入（A 入口机 / B 出口机 都要装）

面板「设备组管理」里每条设备组都有对接命令，root 执行：

```bash
curl -fsSL https://raw.githubusercontent.com/andy0715888/nyanlike-panel/main/agent/install.sh \
  | bash -s -- --server http://面板IP:8080 --token 设备组密钥
```

- **A 机**：绑「入口」类型设备组（可选直出 / 强制直出）
- **B 机**：绑「出口」类型设备组，用户建规则时把「出口节点」选它

用户建规则时选 A 入口 + B 出口，链路就是：

```
用户 → A:10000(DNAT) → B:relay_port(中转) → 目标 ip:port
```

- A 机只做入口 DNAT，把目标改写成 `B设备IP:relay_port`
- B 机收到后 DNAT 到真实目标，并对自己出口方向做限速
- B 机离线时该规则进入 `pending`，不会下发脏规则

## 限速（三级）

| 层级 | 位置 | 说明 |
| --- | --- | --- |
| 套餐 | 管理/套餐管理 → 限速 | 购买/续费时自动写进用户当前限速 |
| 账号 | 管理/用户管理 → 限速 | 单独改某个用户，覆盖套餐下发值 |
| 单条规则 | 转发规则弹窗 → 单条限速 | 为空则跟随账号，填 0 为不限 |

生效优先级：**单条规则 > 账号 > 套餐**。节点侧用 `tc htb` + `mangle CONNMARK` 按连接打标，`0` 表示不限速。
一条规则两段链路（A 入口、B 出口）各自按同一 Mbps 限速。

## 功能对照

| NyanPass 菜单 | 本项目 | 说明 |
| --- | --- | --- |
| 主页 | 主页 | 站点名/版本/公告、流量进度、账号摘要（含限速） |
| 个人中心 | 个人中心 | UID、到期、套餐、用户组、邀请码、改密、邀请记录 |
| 转发规则 | 转发规则 | 新建/编辑/删除/启停、排序、分组标签、批量启停·分组·删除、导出 CSV；支持 A 入口 + B 出口 + 单条限速 |
| 商城 | 商城 | 套餐卡片购买（余额扣款，显示限速）、兑换码兑换 |
| 我的订单 | 我的订单 | 订单列表 |
| 节点状态 | 节点状态 | 设备组在线数、端口段、倍率、设备明细 |
| 仪表盘 | 管理/仪表盘 | 今日·昨日流量、充值、用户数、规则数、在线设备、今日排行 |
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

超出 `traffic_total` 后该用户全部规则置「超流量」并在节点侧撤销。

## Agent 行为

1. `POST /agent/hello` 上报 token，按「token + 来源 IP」登记设备；
2. 每 30s 拉 `/agent/config`：入口设备拿到 `rules`（含 A→B 隧道标记、限速值），出口设备拿到 `relays`（本机组的中转规则）；
3. 入口用 `nat PREROUTING → NYF_<id>` 做 DNAT；出口用 `NYR_<id>` 做中转 DNAT；
4. 限速：`mangle PREROUTING/OUTPUT` 按目标端口 `CONNMARK` 打标 → `tc htb` 类 + `fw` 过滤器；
5. 每 15s 读 `iptables -v -x` 上报 `/agent/report`，服务端折算计费后累加；
6. 规则删除/暂停后下一轮自动清链，进程退出（SIGINT）时清空自己的链。

调试：`--dry-run` 只打印命令；`--simulate` 用假流量跑通面板（Windows 下也能试）。

## 接口速查（`/api/v1`）

- 公共：`GET guest/site_info`、`POST auth/login`、`POST auth/register`
- 用户：`GET user/info`、`POST user/password`、`GET/POST user/rules`、`PUT/DELETE user/rules/:id`、`POST user/rules/batch`、`POST user/rules/sort`、`GET user/rules/export`、`GET shop/packages`、`POST shop/buy`、`POST user/redeem`、`GET user/orders`、`GET nodes`
- 管理：`dashboard`、`site`、`users`、`users/:id`、`groups`、`packages`、`orders`、`redeem`、`devices`、`devices/groups`、`rules`、`invites`
- 节点：`POST agent/hello`、`GET agent/config`、`POST agent/report`、`POST agent/heartbeat`

## 生产建议

1. 改默认管理员密码；
2. 面板前挂 Nginx + HTTPS，「站点设置 → 面板对外地址」填 HTTPS 域名（否则对接命令拿到的是内网地址）；
3. 面板端口别直接暴露公网，设备组密钥等于转发权限；
4. 定期备份 `server/data/panel.db`；
5. 节点机需 root，`ip_forward` 与 `iptables`/`tc` 必须可用。
