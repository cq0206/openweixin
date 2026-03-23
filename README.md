# openweixin

一个开源桥接器，把微信消息接入任何 OpenAI 兼容 Agent。  
项目思路参考了 [wechat-to-anything](https://github.com/kellyvv/wechat-to-anything)，但这里做成了可二次开发的 TypeScript 工程结构（CLI + 网关 + 路由 + 协议解析）。

## 能力

- 微信消息转发到任意 OpenAI 兼容 `POST /v1/chat/completions`
- 多 Agent 路由：`@agent`、`@list`、`@切换 name`
- 图片入站自动转 OpenAI Vision `image_url`（data URI）
- Agent 出站多媒体协议：
  - `![alt](url-or-path)` 图片
  - `[audio:url-or-path]`
  - `[video:url-or-path]`
  - `[file:url-or-path]`
- 每个会话按 Agent 维度维持短期上下文

## 快速开始

### 1) 安装依赖

```bash
npm install
```

### 2) 准备环境变量

```bash
cp .env.example .env
```

至少需要配置：

- `WECHATY_PUPPET`
- `WECHATY_PUPPET_SERVICE_TOKEN`
- `OPENAI_API_KEY`（或命令行 `--api-key`）

### 3) 启动一个本地示例 Agent（可选）

```bash
node examples/mock-agent.mjs
```

### 4) 启动 openweixin

单 Agent：

```bash
npm run dev -- http://127.0.0.1:8787/v1
```

多 Agent：

```bash
npm run dev -- \
  --agent codex=http://127.0.0.1:8787/v1 \
  --agent review=http://127.0.0.1:8790/v1 \
  --default codex
```

首次运行会在终端输出二维码，微信扫码后即可收发。

## 微信内路由命令

- `@list` 查看可用 Agent 与默认 Agent
- `@切换 review` 切换默认 Agent
- `@review 帮我审一下这段代码` 指定本次消息路由到某个 Agent

## CLI 参数

```bash
openweixin [agentUrl]
  --agent <name=url>            多个 Agent（可重复）
  --default <name>              默认 Agent 名
  --model <name>                请求模型名（默认 gpt-4.1-mini）
  --api-key <key>               API Key（也可走环境变量）
  --api-key-env <envName>       API Key 读取的环境变量名
  --bot-name <name>             Wechaty bot name
  --context-size <n>            每个 chat/agent 保留的历史消息数
  --system-prompt <prompt>      系统提示词
  --mention-required-in-room    群聊内仅 @ 机器人时响应
  --wechaty-puppet <name>       Wechaty puppet
  --wechaty-token <token>       Wechaty puppet token
  --media-dir <path>            媒体临时目录
```

## 开发

```bash
npm run test
npm run build
```

## 项目结构

```text
src/
  cli.ts                 # 命令入口
  bridge.ts              # 主桥接运行时
  config.ts              # 参数与环境变量解析
  router.ts              # 多 Agent 路由逻辑
  agent/openai.ts        # OpenAI 兼容客户端
  wechat/gateway.ts      # Wechaty 网关
  wechat/message.ts      # 微信消息解析（含图片转 data URI）
  media/protocol.ts      # Agent 回复多媒体协议解析
  media/source.ts        # 多媒体来源解析（URL/路径/data URI）
```

## 开源建议

可以直接发布到 GitHub，再按需补充：

- 认证与会话持久化
- 语音转文字与语音气泡格式转换
- ACP / MCP 等更通用 Agent 协议适配

## License

MIT

