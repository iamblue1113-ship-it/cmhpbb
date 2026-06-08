# 电商周末订单审核排班

一个网页排班工具。成员无需登录即可查看排班，管理员输入密码后可以维护成员、调整单日排班。

## 本地运行

```bash
npm install
npm run dev
```

然后打开 `http://localhost:3000`。

## 环境变量

- `ADMIN_PASSWORD`: 管理密码。未设置时，本地开发默认密码是 `admin123`。
- Vercel KV 连接变量：部署到 Vercel 后绑定 KV/Redis 存储即可自动使用。

## 腾讯云 EdgeOne Pages 部署

项目已包含 `edgeone.json`，用于部署到腾讯云 EdgeOne Pages，并把云函数区域优先设置到中国大陆广州。

部署步骤见 `DEPLOY_EDGEONE.md`。

## 排班规则

- `2026-05-30` 和 `2026-05-31` 是大周。
- 大周：周六 1 人、周日 1 人。
- 小周：只排周日 1 人。
- 成员按列表顺序固定轮换。
