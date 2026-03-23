import path from "node:path";
import qrcodeTerminal from "qrcode-terminal";
import { WechatyBuilder } from "wechaty";
import { parseIncomingMessage } from "./message.js";
import { BridgeEvent, BridgeGateway, OutboundChunk } from "../types.js";
import { resolveOutboundSource } from "../media/source.js";

type GatewayConfig = {
  botName: string;
  mentionRequiredInRoom: boolean;
  wechatyPuppet?: string;
  wechatyToken?: string;
  mediaDir: string;
  cwd: string;
};

export class WechatGateway implements BridgeGateway {
  private readonly config: GatewayConfig;

  constructor(config: GatewayConfig) {
    this.config = config;
  }

  private async sendChunks(message: any, chunks: OutboundChunk[]): Promise<void> {
    for (const chunk of chunks) {
      if (chunk.type === "text") {
        await message.say(chunk.text);
        continue;
      }

      const fileBox = await resolveOutboundSource(
        chunk.source,
        this.config.cwd,
        path.join(this.config.mediaDir, "outgoing"),
      );
      await message.say(fileBox);
    }
  }

  async start(onEvent: (event: BridgeEvent) => Promise<void>): Promise<void> {
    const options: any = {
      name: this.config.botName,
    };

    if (this.config.wechatyPuppet) {
      options.puppet = this.config.wechatyPuppet;
    }
    if (this.config.wechatyToken) {
      options.puppetOptions = {
        token: this.config.wechatyToken,
      };
    }

    const bot = WechatyBuilder.build(options);

    console.log("[openweixin] login state is persisted by the puppet service and reused on next launch when available");

    bot.on("scan", (qrcode: string, status: number) => {
      if (qrcode) {
        console.log(`\n[openweixin] scan status=${status}, use WeChat to scan:\n`);
        qrcodeTerminal.generate(qrcode, { small: true });
      }
    });

    bot.on("login", (user: any) => {
      console.log(`[openweixin] logged in as ${user?.name?.() || user?.id || "unknown"}`);
    });

    bot.on("logout", (user: any) => {
      console.log(`[openweixin] logout: ${user?.name?.() || user?.id || "unknown"}`);
    });

    bot.on("message", async (message: any) => {
      try {
        if (message.self()) {
          return;
        }

        if (this.config.mentionRequiredInRoom && message.room()) {
          const mentioned = typeof message.mentionSelf === "function"
            ? await message.mentionSelf()
            : false;
          if (!mentioned) {
            return;
          }
        }

        const parsed = await parseIncomingMessage(message, path.join(this.config.mediaDir, "incoming"));
        const talker = message.talker();
        const room = message.room();
        const chatId = room?.id || talker?.id || "unknown";

        const event: BridgeEvent = {
          chatId,
          senderId: talker?.id || "unknown",
          senderName: talker?.name?.() || "unknown",
          text: parsed.text,
          content: parsed.content,
          replyText: async (text: string) => {
            if (!text.trim()) {
              return;
            }
            await message.say(text);
          },
          replyChunks: async (chunks: OutboundChunk[]) => {
            await this.sendChunks(message, chunks);
          },
        };

        await onEvent(event);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error(`[openweixin] message handler failed: ${msg}`);
        await message.say(`openweixin 处理失败: ${msg}`);
      }
    });

    await bot.start();
    console.log("[openweixin] bot started");
  }
}
