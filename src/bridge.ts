import { AgentConfig, RuntimeConfig } from "./config.js";
import { parseOutboundChunks } from "./media/protocol.js";
import { rewriteUserContentText } from "./media/content.js";
import { AgentRouter } from "./router.js";
import { ConversationMemory } from "./state/memory.js";
import { BridgeEvent, BridgeGateway, ChatMessage } from "./types.js";
import { createOpenAICompatibleAgent } from "./agent/openai.js";

type BridgeOptions = {
  gateway: BridgeGateway;
  config: RuntimeConfig;
};

export class BridgeRuntime {
  private readonly gateway: BridgeGateway;
  private readonly config: RuntimeConfig;
  private readonly memory = new ConversationMemory();
  private readonly router: AgentRouter;
  private readonly agents = new Map<string, ReturnType<typeof createOpenAICompatibleAgent>>();

  constructor(options: BridgeOptions) {
    this.gateway = options.gateway;
    this.config = options.config;
    this.router = new AgentRouter(
      options.config.agents.map((a) => a.name),
      options.config.defaultAgent,
    );

    for (const agent of options.config.agents) {
      this.agents.set(agent.name, createOpenAICompatibleAgent(agent));
    }
  }

  async start(): Promise<void> {
    await this.gateway.start(async (event) => {
      await this.handleEvent(event);
    });
  }

  private buildUserMessage(event: BridgeEvent, rewrittenText: string): ChatMessage {
    const content = rewriteUserContentText(event.content, rewrittenText.trim());
    return {
      role: "user",
      content,
    };
  }

  private historyKey(chatId: string, agentName: string): string {
    return `${chatId}:${agentName}`;
  }

  private appendAndClipHistory(historyKey: string, user: ChatMessage, assistant: ChatMessage): ChatMessage[] {
    return this.memory.append(historyKey, this.config.contextSize, user, assistant);
  }

  private getExistingHistory(historyKey: string): ChatMessage[] {
    return this.memory.get(historyKey);
  }

  private toAgentRequest(history: ChatMessage[], user: ChatMessage, systemPrompt?: string): ChatMessage[] {
    const request: ChatMessage[] = [];
    if (systemPrompt?.trim()) {
      request.push({
        role: "system",
        content: systemPrompt.trim(),
      });
    }
    request.push(...history, user);
    return request;
  }

  private async handleEvent(event: BridgeEvent): Promise<void> {
    const route = this.router.resolve(event.text);

    if (route.immediateReply) {
      await event.replyText(route.immediateReply);
      if (!route.text) {
        return;
      }
    }

    const agent = this.agents.get(route.agentName);
    if (!agent) {
      await event.replyText(`Agent '${route.agentName}' 未配置。`);
      return;
    }

    const effectiveText = route.text || event.text;
    const userMessage = this.buildUserMessage(event, effectiveText);
    const key = this.historyKey(event.chatId, route.agentName);
    const history = this.getExistingHistory(key);
    const messages = this.toAgentRequest(history, userMessage, this.config.systemPrompt);

    try {
      const responseText = await agent.complete(messages);
      const assistantMessage: ChatMessage = { role: "assistant", content: responseText };

      this.appendAndClipHistory(key, userMessage, assistantMessage);

      const chunks = parseOutboundChunks(responseText);
      await event.replyChunks(chunks);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await event.replyText(`调用 Agent 失败: ${message}`);
    }
  }
}

export function normalizeAgents(agents: AgentConfig[]): AgentConfig[] {
  return agents.map((agent) => ({
    ...agent,
    baseUrl: agent.baseUrl.replace(/\/$/, ""),
  }));
}
