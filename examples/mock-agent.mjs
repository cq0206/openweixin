import http from "node:http";

const port = Number(process.env.PORT || "8787");

const server = http.createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
    res.statusCode = 404;
    res.end("not found");
    return;
  }

  let body = "";
  for await (const chunk of req) {
    body += chunk.toString("utf8");
  }

  const payload = JSON.parse(body || "{}");
  const messages = payload.messages || [];
  const userMessage = messages[messages.length - 1];
  const content = userMessage?.content;

  let text = "";
  if (typeof content === "string") {
    text = content;
  } else if (Array.isArray(content)) {
    const hasImage = content.some((item) => item?.type === "image_url");
    text = hasImage ? "我收到了图片输入。" : "我收到了多模态输入。";
  }

  const reply = text
    ? `mock-agent 收到: ${text}`
    : "mock-agent 收到你的消息。";

  const response = {
    id: "chatcmpl-mock",
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: payload.model || "mock-model",
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: `${reply}\n\n![示例图](https://picsum.photos/360/200)`,
        },
      },
    ],
  };

  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(response));
});

server.listen(port, () => {
  console.log(`mock agent listening on http://127.0.0.1:${port}/v1/chat/completions`);
});

