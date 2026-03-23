import { ChatMessage } from "../types.js";
import { AgentConfig } from "../config.js";

export type AgentClient = {
  name: string;
  complete: (messages: ChatMessage[]) => Promise<string>;
};

function normalizeEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/$/, "");
  if (trimmed.endsWith("/chat/completions")) {
    return trimmed;
  }
  return `${trimmed}/chat/completions`;
}

function extractContent(payload: any): string {
  const raw = payload?.choices?.[0]?.message?.content;

  if (typeof raw === "string") {
    return raw;
  }

  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }
        if (item?.type === "text" && typeof item?.text === "string") {
          return item.text;
        }
        return "";
      })
      .join("\n")
      .trim();
  }

  return "";
}

export function createOpenAICompatibleAgent(config: AgentConfig): AgentClient {
  const endpoint = normalizeEndpoint(config.baseUrl);

  return {
    name: config.name,
    async complete(messages: ChatMessage[]): Promise<string> {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (config.apiKey) {
        headers.Authorization = `Bearer ${config.apiKey}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120_000);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model: config.model,
            messages,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const bodyText = await response.text();
          throw new Error(`Agent ${config.name} returned ${response.status}: ${bodyText}`);
        }

        const payload = await response.json();
        const content = extractContent(payload);

        if (!content) {
          throw new Error(`Agent ${config.name} returned empty content`);
        }

        return content;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
