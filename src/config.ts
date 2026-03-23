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

type QuickAgentOption = boolean | string | undefined;

type ParsedArgs = {
  agent: string[];
  default?: string;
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
  codex?: QuickAgentOption;
  gemini?: QuickAgentOption;
  claude?: QuickAgentOption;
  openclaw?: QuickAgentOption;
};

type QuickAgentPreset = {
  name: "codex" | "gemini" | "claude" | "openclaw";
  option: QuickAgentOption;
  envName: string;
  defaultUrl: string;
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

function resolveQuickUrl(option: QuickAgentOption, envName: string, defaultUrl: string): string | undefined {
  if (typeof option === "string") {
    return option.trim();
  }
  if (option === true) {
    return process.env[envName]?.trim() || defaultUrl;
  }
  return undefined;
}

function buildQuickAgents(args: ParsedArgs, apiKey: string | undefined, model: string): AgentConfig[] {
  const presets: QuickAgentPreset[] = [
    {
      name: "codex",
      option: args.codex,
      envName: "OPENWEIXIN_CODEX_URL",
      defaultUrl: "http://127.0.0.1:8787/v1",
    },
    {
      name: "gemini",
      option: args.gemini,
      envName: "OPENWEIXIN_GEMINI_URL",
      defaultUrl: "http://127.0.0.1:8788/v1",
    },
    {
      name: "claude",
      option: args.claude,
      envName: "OPENWEIXIN_CLAUDE_URL",
      defaultUrl: "http://127.0.0.1:8789/v1",
    },
    {
      name: "openclaw",
      option: args.openclaw,
      envName: "OPENWEIXIN_OPENCLAW_URL",
      defaultUrl: "http://127.0.0.1:8800/v1",
    },
  ];

  const agents: AgentConfig[] = [];
  for (const preset of presets) {
    const url = resolveQuickUrl(preset.option, preset.envName, preset.defaultUrl);
    if (!url) {
      continue;
    }
    agents.push({
      name: preset.name,
      baseUrl: url,
      apiKey,
      model,
    });
  }

  return agents;
}

function buildAgents(args: ParsedArgs, positionalAgentUrl?: string): AgentConfig[] {
  const apiKey = args.apiKey ?? process.env[args.apiKeyEnv];
  const model = args.model;

  const explicitAgents: AgentConfig[] = args.agent.map((spec) => {
    const parsed = parseAgentSpec(spec);
    return {
      name: parsed.name,
      baseUrl: parsed.baseUrl,
      apiKey,
      model,
    };
  });

  const quickAgents = buildQuickAgents(args, apiKey, model);
  const mergedAgents = [...explicitAgents];
  const names = new Set(mergedAgents.map((a) => a.name));
  for (const agent of quickAgents) {
    if (!names.has(agent.name)) {
      mergedAgents.push(agent);
      names.add(agent.name);
    }
  }

  if (mergedAgents.length === 0 && positionalAgentUrl) {
    return [
      {
        name: "default",
        baseUrl: positionalAgentUrl.trim(),
        apiKey,
        model,
      },
    ];
  }

  return mergedAgents;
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
    .option("--codex [url]", "quick add codex agent (uses OPENWEIXIN_CODEX_URL or default local URL)")
    .option("--gemini [url]", "quick add gemini agent (uses OPENWEIXIN_GEMINI_URL or default local URL)")
    .option("--claude [url]", "quick add claude agent (uses OPENWEIXIN_CLAUDE_URL or default local URL)")
    .option("--openclaw [url]", "quick add openclaw agent (uses OPENWEIXIN_OPENCLAW_URL or default local URL)")
    .option("--default <name>", "default agent name", process.env.OPENWEIXIN_DEFAULT_AGENT)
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
    .addHelpText("after", `
Quick start:
  npx openweixin --codex
  npx openweixin --gemini
  npx openweixin --claude
  npx openweixin --openclaw
  npx openweixin http://your-agent:8000/v1
`)
    .showHelpAfterError();

  program.parse(argv);
  const positionalAgentUrl = program.args[0] as string | undefined;
  const args = program.opts<ParsedArgs>();

  const agents = buildAgents(args, positionalAgentUrl);

  if (agents.length === 0) {
    throw new Error("No agent configured. Use --agent name=url or provide [agentUrl].");
  }

  const agentNames = new Set(agents.map((a) => a.name));
  const defaultAgent = (args.default || agents[0]?.name || "default").trim();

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
