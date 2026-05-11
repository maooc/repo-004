# 投诉举报受理与督办系统 MVP

这是一个投诉举报受理与督办系统的最小可行产品（MVP）后端，专注于跑通投诉登记到办理回访的核心业务闭环。

## 技术栈

- Node.js 20
- NestJS 10
- Prisma 5
- PostgreSQL 15
- Redis 7
- JWT 鉴权

## 项目结构

```
complaint-intake-supervision-system/
├── prisma/
│   ├── schema.prisma    # 数据模型定义（6张表）
│   └── seed.ts          # 测试数据种子
├── src/
│   ├── assignment/       # 案件派单模块
│   ├── audit/            # 审计日志模块
│   ├── auth/             # JWT 认证模块
│   ├── common/           # 公共组件（RBAC）
│   ├── complaint/        # 投诉案件管理模块
│   ├── feedback/         # 办理反馈模块
│   ├── notification/     # 通知日志模块（Mock）
│   ├── prisma/           # Prisma 服务封装
│   ├── user/             # 用户管理模块
│   ├── app.module.ts
│   └── main.ts
├── Dockerfile
├── docker-entrypoint.sh
├── package.json
└── README.md
```

## 数据表设计（6张表）

| 表名 | 说明 |
|------|------|
| `user_account` | 用户账户表 |
| `complaint_case` | 投诉案件表 |
| `case_assignment` | 案件分派表 |
| `case_feedback` | 办理反馈表 |
| `notification_log` | 通知日志表 |
| `audit_log` | 审计日志表 |

## 角色定义

| 角色 | 英文标识 | 权限说明 |
|------|----------|----------|
| 投诉人 | `complainant` | 通过查询码查看自己案件的进度（无需登录） |
| 受理员 | `intake_staff` | 查看所有案件、派单、回访归档 |
| 承办单位 | `handler_unit` | 仅能查看分派给自己的案件、提交办理反馈或退回 |
| 督导员 | `supervisor` | 查看所有案件、查看审计日志和通知日志 |
| 管理员 | `admin` | 最高权限 |

## 案件状态流转

```
submitted (已提交) 
    → accepted (已受理)
    → assigned (已派单)
    → processing (办理中)
        → returned (退回重办) → assigned → processing
    → replied (已回复)
    → closed (已归档)
```

## 快速开始

### Dockerfile 一键启动

项目已提供自包含 `Dockerfile`。镜像内包含 Node.js 运行环境、PostgreSQL 与 Redis；容器启动时会自动启动依赖服务、同步 Prisma schema、写入种子数据并运行 NestJS 服务。

```bash
docker build -t complaint-intake-supervision-system .
docker run -d -p 18004:3000 --name docker-question-004 complaint-intake-supervision-system
```

服务将在 http://127.0.0.1:18004 启动，API 前缀为 `/api`。

如需进入容器调试：

```bash
docker exec -it docker-question-004 bash
```

### 本地开发

#### 1. 安装依赖

```bash
npm install
```

#### 2. 准备 PostgreSQL 和 Redis

本地开发需要可用的 PostgreSQL 和 Redis，并确保 `.env` 中的 `DATABASE_URL` 与 `REDIS_URL` 可连接。

#### 3. 生成 Prisma Client

```bash
npx prisma generate
```

#### 4. 同步数据库结构

```bash
npx prisma db push
```

#### 5. 填充测试数据

```bash
npx prisma db seed
```

#### 6. 启动应用

```bash
npm run start:dev
```

服务将在 http://localhost:3000 启动，API 前缀为 `/api`。

## 测试账号

所有测试账号的默认密码均为：`123456`

| 用户名 | 角色 | 单位ID | 说明 |
|--------|------|--------|------|
| `admin` | admin | ADMIN_001 | 系统管理员 |
| `supervisor` | supervisor | SUP_001 | 督导员 |
| `intake` | intake_staff | INTAKE_001 | 受理员张三 |
| `city_mgmt` | handler_unit | CITY_MGMT_001 | 城管承办单位 |
| `env` | handler_unit | ENV_001 | 环保承办单位 |

## Seed 案件

| 查询码 | 标题 | 状态 | 承办单位 |
|--------|------|------|----------|
| TS2024010001 | 小区周边噪音扰民 | submitted (已提交) | 未派单 |
| TS2024010002 | 河道水体发黑发臭 | assigned (已派单) | 环保承办单位 (env) |

## API 接口示例

### 1. 登录

**请求：**
```bash
curl -X POST http://127.0.0.1:18004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "intake", "password": "123456"}'
```

**响应：**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "clxxxxxx",
    "username": "intake",
    "role": "intake_staff",
    "displayName": "受理员张三",
    "unitId": "INTAKE_001"
  }
}
```

### 2. 投诉人提交投诉（无需登录）

**请求：**
```bash
curl -X POST http://127.0.0.1:18004/api/complaints/submit \
  -H "Content-Type: application/json" \
  -d '{
    "title": "小区周边夜间施工噪音扰民",
    "content": "市民反映，幸福小区周边工地夜间施工噪音严重，施工时间持续到凌晨2点，家中老人和孩子无法正常入睡。",
    "complainantName": "李市民",
    "complainantPhone": "13912345678",
    "category": "噪音污染"
  }'
```

**响应：**
```json
{
  "id": "clxxxxxx",
  "queryCode": "TS2024010003",
  "status": "submitted",
  "submittedAt": "2024-01-15T10:30:00.000Z"
}
```

### 3. 查询投诉进度（用查询码，无需登录）

**请求：**
```bash
curl "http://127.0.0.1:18004/api/complaints/progress?queryCode=TS2024010003"
```

**响应：**
```json
{
  "id": "clxxxxxx",
  "queryCode": "TS2024010003",
  "title": "小区周边夜间施工噪音扰民",
  "status": "submitted",
  "submittedAt": "2024-01-15T10:30:00.000Z",
  "acceptedAt": null,
  "closedAt": null,
  "feedbacks": []
}
```

### 4. 受理员查看案件列表

**请求：**
```bash
curl http://127.0.0.1:18004/api/complaints \
  -H "Authorization: Bearer <access_token>"
```

### 5. 查看案件详情

**请求：**
```bash
curl http://127.0.0.1:18004/api/complaints/<case_id> \
  -H "Authorization: Bearer <access_token>"
```

### 6. 受理员派单

**请求：**
```bash
# 先获取承办单位列表
curl http://127.0.0.1:18004/api/users/handler-units \
  -H "Authorization: Bearer <access_token>"

# 派单给城管承办单位
curl -X POST http://127.0.0.1:18004/api/assignments/assign \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "<case_id>",
    "handlerUnitId": "<handler_unit_id>",
    "category": "噪音污染"
  }'
```

### 7. 承办单位接收案件

**请求：**
```bash
# 使用 city_mgmt 账号登录获取 token
curl -X POST http://127.0.0.1:18004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "city_mgmt", "password": "123456"}'

# 查看分派给自己的案件
curl http://127.0.0.1:18004/api/assignments/my \
  -H "Authorization: Bearer <city_mgmt_token>"

# 接收案件
curl -X POST http://127.0.0.1:18004/api/assignments/receive \
  -H "Authorization: Bearer <city_mgmt_token>" \
  -H "Content-Type: application/json" \
  -d '{"caseId": "<case_id>"}'
```

### 8. 承办单位提交办理反馈

**请求：**
```bash
curl -X POST http://127.0.0.1:18004/api/feedbacks/submit \
  -H "Authorization: Bearer <city_mgmt_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "<case_id>",
    "content": "已安排执法人员现场核查，对施工单位进行了约谈，责令其严格遵守夜间施工规定，22:00后停止施工。施工单位已承诺整改。"
  }'
```

### 9. 退回重办

**请求：**
```bash
curl -X POST http://127.0.0.1:18004/api/feedbacks/return \
  -H "Authorization: Bearer <city_mgmt_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "<case_id>",
    "reason": "该案件不属于城管职责范围，建议转环保部门处理。"
  }'
```

### 10. 受理员回访归档

**请求：**
```bash
# 使用 intake 账号登录
curl -X POST http://127.0.0.1:18004/api/feedbacks/close \
  -H "Authorization: Bearer <intake_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "<case_id>",
    "visitResult": "已电话回访投诉人，投诉人表示已无夜间施工噪音，对处理结果满意。",
    "satisfaction": "满意"
  }'
```

### 11. 超期提醒扫描（手动触发）

**请求：**
```bash
curl -X POST http://127.0.0.1:18004/api/notifications/scan-overdue \
  -H "Authorization: Bearer <access_token>"
```

### 12. 审计日志查询

**请求：**
```bash
curl "http://127.0.0.1:18004/api/audit/logs?caseId=<case_id>" \
  -H "Authorization: Bearer <supervisor_or_admin_token>"
```

## 验收步骤

### 步骤 1：投诉人提交噪音扰民投诉并拿到查询码

```bash
curl -X POST http://127.0.0.1:18004/api/complaints/submit \
  -H "Content-Type: application/json" \
  -d '{
    "title": "夜间施工噪音扰民",
    "content": "幸福小区东门工地夜间施工到凌晨2点，严重影响周边居民休息。",
    "complainantName": "张居民",
    "complainantPhone": "13800138001",
    "category": "噪音污染"
  }'
```

记录返回的 `queryCode`，例如 `TS2024019999`。

### 步骤 2：受理员派给「城管承办单位」

1. 以 `intake` 账号登录获取 token
2. 获取承办单位列表，找到 `city_mgmt` 的 ID
3. 派单给城管承办单位

```bash
# 登录获取 token
TOKEN=$(curl -s -X POST http://127.0.0.1:18004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "intake", "password": "123456"}' | jq -r '.access_token')

# 获取承办单位列表
curl http://127.0.0.1:18004/api/users/handler-units \
  -H "Authorization: Bearer $TOKEN"

# 派单（注意替换 case_id 和 handlerUnitId）
curl -X POST http://127.0.0.1:18004/api/assignments/assign \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "<步骤1返回的案件ID>",
    "handlerUnitId": "<city_mgmt的unit_id: CITY_MGMT_001>",
    "category": "噪音污染"
  }'
```

### 步骤 3：承办单位提交处理结果

```bash
# 城管承办单位登录
CITY_MGMT_TOKEN=$(curl -s -X POST http://127.0.0.1:18004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "city_mgmt", "password": "123456"}' | jq -r '.access_token')

# 接收案件
curl -X POST http://127.0.0.1:18004/api/assignments/receive \
  -H "Authorization: Bearer $CITY_MGMT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"caseId": "<案件ID>"}'

# 提交办理反馈
curl -X POST http://127.0.0.1:18004/api/feedbacks/submit \
  -H "Authorization: Bearer $CITY_MGMT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "<案件ID>",
    "content": "已对施工单位进行现场检查，责令其立即整改，严格遵守夜间施工规定（22:00-次日6:00禁止施工作业）。施工单位负责人已签字承诺整改。"
  }'
```

### 步骤 4：受理员回访归档

```bash
# 使用 intake token 归档
curl -X POST http://127.0.0.1:18004/api/feedbacks/close \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "<案件ID>",
    "visitResult": "已回访投诉人，投诉人表示近两日已无夜间施工噪音，对处理结果非常满意。",
    "satisfaction": "非常满意"
  }'
```

### 步骤 5：用其他单位账号访问该案件应返回 403

```bash
# 环保承办单位登录
ENV_TOKEN=$(curl -s -X POST http://127.0.0.1:18004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "env", "password": "123456"}' | jq -r '.access_token')

# 尝试访问不属于自己的案件（应该返回 403 Forbidden）
curl -i http://127.0.0.1:18004/api/complaints/<案件ID> \
  -H "Authorization: Bearer $ENV_TOKEN"
```

预期结果：返回 HTTP 403 状态码，响应为 `{"statusCode":403,"message":"无权访问该案件"}`

## 边界场景实现

1. **同一案件 closed 后不能再提交反馈**
   - 在 `feedback.service.ts` 中检查案件状态，已归档的案件会返回错误

2. **非承办单位无权查看**
   - 在 `complaint.service.ts` 的 `getCaseDetail` 方法中验证权限
   - 承办单位只能查看分派给自己的案件

3. **重复回访归档返回幂等结果**
   - 在 `feedback.service.ts` 的 `closeCase` 方法中，如果案件已归档，直接返回现有状态（幂等）

## Mock Providers

以下服务均使用 Mock 实现，不连接真实服务：

- **短信提醒** (`SmsProvider`): 仅打印日志到控制台
- **电话回访**: 无独立模块，回访记录通过反馈接口记录
- **附件存储**: MVP 版本暂不实现附件功能

## 企业级特征

- **RBAC 权限控制**: 基于角色的访问控制，使用 `@Roles()` 装饰器
- **审计日志**: 记录派单、退回、反馈、归档操作

## 许可证

UNLICENSED
