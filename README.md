# QQ Bot

一个支持多 QQ 机器人管理的全栈 TypeScript 项目：

- 后端：Fastify 5
- 前端：Vue 3 + Vue Router + Vite
- 数据库：SQLite + Drizzle ORM
- 安全：管理员 Session、CSRF、登录限流、AES-256-GCM 凭据加密

## 启动

```bash
pnpm install
cp .env.example .env
pnpm dev
```

开发时打开 <http://127.0.0.1:5173>。首次启动会自动创建
`./data/db/qq-bot.sqlite` 并执行 `drizzle/` 下尚未应用的迁移。

本地管理员来自 `.env` 中的 `ADMIN_USERNAME` 和 `ADMIN_PASSWORD`。数据库文件、实际
`.env`、WAL 文件和构建产物均不会提交到 Git。

## 密钥配置

机器人 API Key 和 Secret 使用独立的 32 字节主密钥加密。生成新密钥：

```bash
pnpm secret:generate
```

将输出写入 `BOT_CREDENTIALS_KEY`。生产环境必须安全保存该密钥；密钥丢失后已有机器人
凭据无法恢复，也不能随意更换。

生产环境还必须移除明文 `ADMIN_PASSWORD`，并生成 Argon2 密码哈希：

```bash
pnpm auth:hash
```

将输出配置为 `ADMIN_PASSWORD_HASH`，并确保站点只通过 HTTPS 访问。

## 数据库迁移

修改 `src/server/database/schema.ts` 后生成迁移：

```bash
pnpm db:generate
```

应用迁移或启动 Drizzle Studio：

```bash
pnpm db:migrate
pnpm db:studio
```

应用启动也会自动执行迁移。迁移 SQL 和元数据必须提交，数据库文件不能提交。部署时需
同时包含 `drizzle/` 目录，并为 `data/db` 提供持久化磁盘。

## 常用命令

```bash
pnpm typecheck  # 服务端、测试和 Vue 类型检查
pnpm test       # SQLite、加密和 API 集成测试
pnpm build      # 生成 dist 生产文件
pnpm start      # 运行生产构建
```

## 数据模型

- `bots`：机器人元数据、加密凭据、启用和归档状态。
- `messages`：按 `bot_id` 隔离的持久化消息。
- `config_definitions`：配置类型、说明和 `default_value`。
- `config_values`：全局或机器人级配置覆盖。

配置有效值按“机器人覆盖 → 全局覆盖 → 系统默认值”解析。第一版不预置配置定义；新增
QQ 功能时应通过数据库迁移加入对应定义和默认值。

## 当前接口

- `GET /api/health`：健康检查。
- `/api/auth/*`：管理员登录、Session、CSRF 和退出。
- `GET/POST /api/bots`：机器人列表和创建。
- `GET/PATCH /api/bots/:botId`：机器人详情和编辑。
- `POST /api/bots/:botId/archive|restore`：归档和恢复。
- `GET/POST /api/bots/:botId/messages`：分页读取和写入机器人消息。
- `GET/PUT/DELETE /api/config/:key`：全局配置覆盖。
- `GET /api/bots/:botId/config`：读取机器人有效配置。
- `PUT/DELETE /api/bots/:botId/config/:key`：机器人配置覆盖。

所有管理接口均要求登录，写接口还要求 CSRF Token。API 永远不会返回机器人凭据明文。
