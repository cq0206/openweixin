import dotenv from "dotenv";
import { Command } from "commander";

dotenv.config();

export type AgentConfig = {
  name: string;
  baseUrl: string;
  apiKey?: string;
  model: string;
};

export type RuntimeConfig = {
  agents: AgentConfig[];
  defaultAgent: string;
  contextSize: number;
  systemPrompt?: string;
  botName: string;
  mentionRequiredInRoom: boolean;
  wechatyPuppet?: string;
  wechatyToken?: string;
  mediaDir: string;
};

type ParsedArgs = {
  agent: string[];
  default: string;
  model: string;
  apiKey?: string;
  apiKeyEnv: string;
  botName: string;
  contextSize: string;
  systemPrompt?: string;
  mentionRequiredInRoom: boolean;
  wechatyPuppet?: string;
  wechatyToken?: string;
  mediaDir: string;
};

function parseAgentSpec(spec: string): { name: string; baseUrl: string } {
  const idx = spec.indexOf("=");
  if (idx <= 0 || idx === spec.length - 1) {
    throw new Error(`Invalid --agent format: ${spec}. Expected name=url`);
  }
  const name = spec.slice(0, idx).trim();
  const baseUrl = spec.slice(idx + 1).trim();
  if (!name || !baseUrl) {
    throw new Error(`Invalid --agent format: ${spec}. Expected name=url`);
  }
  return { name, baseUrl };
}

function buildAgents(args: ParsedArgs, positionalAgentUrl?: string): AgentConfig[] {
  const apiKey = args.apiKey ?? process.env[args.apiKeyEnv];
  const model = args.model;

  if (args.agent.length === 0 && positionalAgentUrl) {
    return [
      {
        name: "default",
        baseUrl: positionalAgentUrl.trim(),
        apiKey,
        model,
      },
    ];
  }

  return args.agent.map((spec) => {
    const parsed = parseAgentSpec(spec);
    return {
      name: parsed.name,
      baseUrl: parsed.baseUrl,
      apiKey,
      model,
    };
  });
}

export function parseConfig(argv: string[] = process.argv): RuntimeConfig {
  const program = new Command();

  program
    .name("openweixin")
    .description("Connect WeChat to any OpenAI-compatible agent")
    .argument("[agentUrl]", "single agent base URL, e.g. http://127.0.0.1:8000/v1")
    .option("-a, --agent <name=url>", "add agent endpoint, can be used multiple times", (v, prev: string[]) => {
      prev.push(v);
      return prev;
    }, [])
    .option("--default <name>", "default agent name", process.env.OPENWEIXIN_DEFAULT_AGENT ?? "default")
    .option("--model <name>", "model name used for chat completions", process.env.OPENWEIXIN_MODEL ?? "gpt-4.1-mini")
    .option("--api-key <key>", "API key for all agents")
    .option("--api-key-env <envName>", "read API key from env var", process.env.OPENWEIXIN_API_KEY_ENV ?? "OPENAI_API_KEY")
    .option("--bot-name <name>", "wechat bot profile name", process.env.OPENWEIXIN_BOT_NAME ?? "openweixin")
    .option("--context-size <n>", "max history messages kept per chat/agent", process.env.OPENWEIXIN_CONTEXT_SIZE ?? "12")
    .option("--system-prompt <prompt>", "optional system prompt for every agent request", process.env.OPENWEIXIN_SYSTEM_PROMPT)
    .option("--mention-required-in-room", "only respond when @mentioned in room chats", process.env.OPENWEIXIN_MENTION_REQUIRED_IN_ROOM === "1")
    .option("--wechaty-puppet <name>", "wechaty puppet name", process.env.WECHATY_PUPPET)
    .option("--wechaty-token <token>", "wechaty puppet service token", process.env.WECHATY_PUPPET_SERVICE_TOKEN)
    .option("--media-dir <path>", "directory for incoming media temp files", process.env.OPENWEIXIN_MEDIA_DIR ?? ".openweixin-media")
    .showHelpAfterError();

  program.parse(argv);
  const positionalAgentUrl = program.args[0] as string | undefined;
  const args = program.opts<ParsedArgs>();

  const agents = buildAgents(args, positionalAgentUrl);

  if (agents.length === 0) {
    throw new Error("No agent configured. Use --agent name=url or provide [agentUrl].");
  }

  const agentNames = new Set(agents.map((a) => a.name));
  const defaultAgent = args.default;

  if (!agentNames.has(defaultAgent)) {
    if (agents.length === 1) {
      agents[0].name = defaultAgent;
    } else {
      throw new Error(`Default agent '${defaultAgent}' is not defined in --agent list.`);
    }
  }

  const contextSize = Number.parseInt(args.contextSize, 10);
  if (!Number.isFinite(contextSize) || contextSize < 2) {
    throw new Error("--context-size must be an integer >= 2");
  }

  return {
    agents,
    defaultAgent,
    contextSize,
    systemPrompt: args.systemPrompt,
    botName: args.botName,
    mentionRequiredInRoom: Boolean(args.mentionRequiredInRoom),
    wechatyPuppet: args.wechatyPuppet,
    wechatyToken: args.wechatyToken,
    mediaDir: args.mediaDir,
  };
}
