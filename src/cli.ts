#!/usr/bin/env node
import path from "node:path";
import { parseConfig } from "./config.js";
import { BridgeRuntime, normalizeAgents } from "./bridge.js";
import { WechatGateway } from "./wechat/gateway.js";

async function main(): Promise<void> {
  const parsed = parseConfig(process.argv);
  const config = {
    ...parsed,
    agents: normalizeAgents(parsed.agents),
  };

  console.log(`[openweixin] default agent: ${config.defaultAgent}`);
  console.log(`[openweixin] agent list: ${config.agents.map((a) => a.name).join(", ")}`);

  const gateway = new WechatGateway({
    botName: config.botName,
    mentionRequiredInRoom: config.mentionRequiredInRoom,
    wechatyPuppet: config.wechatyPuppet,
    wechatyToken: config.wechatyToken,
    mediaDir: config.mediaDir,
    cwd: process.cwd(),
  });

  const runtime = new BridgeRuntime({
    gateway,
    config: {
      ...config,
      mediaDir: path.resolve(config.mediaDir),
    },
  });

  await runtime.start();
}

main().catch((error: unknown) => {
  const msg = error instanceof Error ? error.message : String(error);
  console.error(`[openweixin] startup failed: ${msg}`);
  process.exit(1);
});

