# QQ Bot

一个用于学习的全栈 TypeScript 项目：

- 后端：Fastify 5
- 前端：Vue 3 Composition API + Vite
- 工具：TypeScript 负责类型检查，tsx 负责开发期运行后端

## 启动

```bash
pnpm install
cp .env.example .env
pnpm dev
```

开发时打开 <http://127.0.0.1:5173>。Vite 会把 `/api` 请求代理到
<http://127.0.0.1:3000> 的 Fastify 后端。

默认管理员用户名来自 `.env` 中的 `ADMIN_USERNAME`，密码来自本地开发专用的
`ADMIN_PASSWORD`。不要把实际 `.env` 提交到版本库。

生产环境必须移除 `ADMIN_PASSWORD`，并生成 Argon2 密码哈希：

```bash
pnpm auth:hash
```

将输出配置为 `ADMIN_PASSWORD_HASH`，同时通过密钥管理服务提供至少 32 个随机字符的
`SESSION_SECRET`，并确保站点只通过 HTTPS 访问。

## 常用命令

```bash
pnpm typecheck  # 类型检查
pnpm build      # 生成 dist 生产文件
pnpm start      # 运行已经构建的生产文件
```

## 目录

```text
src/
├── client/          # 浏览器端代码
│   ├── App.vue
│   ├── app.ts
│   ├── index.html
│   ├── router/          # 页面路由
│   ├── views/           # 路由页面
│   └── style.css
└── server/          # Node.js 后端代码
    ├── app.ts       # Fastify 应用
    ├── auth.ts      # 登录、会话与 CSRF 防护
    ├── config.ts    # 环境配置
    ├── index.ts     # 服务入口
    └── router.ts    # API 路由
```

## 当前接口

- `GET /api/health`：健康检查
- `GET /api/auth/session`：读取当前登录状态
- `POST /api/auth/login`：管理员登录
- `POST /api/auth/logout`：退出登录
- `GET /api/messages`：登录后读取内存中的消息
- `POST /api/messages`：登录并通过 CSRF 校验后写入消息

服务重启后，内存消息会清空，这是当前阶段的预期行为。下一步可以依次学习并实现：配置读取、日志、QQ 平台鉴权、事件回调、消息发送、数据库和 WebSocket。
