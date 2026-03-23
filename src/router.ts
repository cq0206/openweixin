export type RouteResult = {
  agentName: string;
  text: string;
  immediateReply?: string;
};

export class AgentRouter {
  private readonly agentNames: Set<string>;
  private defaultAgent: string;

  constructor(agentNames: string[], defaultAgent: string) {
    if (agentNames.length === 0) {
      throw new Error("AgentRouter requires at least one agent");
    }
    this.agentNames = new Set(agentNames);
    this.defaultAgent = defaultAgent;
  }

  getDefaultAgent(): string {
    return this.defaultAgent;
  }

  listAgents(): string[] {
    return [...this.agentNames.values()];
  }

  resolve(inputText: string): RouteResult {
    const text = inputText.trim();

    if (!text.startsWith("@")) {
      return { agentName: this.defaultAgent, text: inputText };
    }

    if (text === "@list") {
      const agents = this.listAgents().join(", ");
      return {
        agentName: this.defaultAgent,
        text: "",
        immediateReply: `可用 Agent: ${agents}\n当前默认: ${this.defaultAgent}`,
      };
    }

    const switchMatch = text.match(/^@(切换|switch)\s+(\S+)$/i);
    if (switchMatch) {
      const next = switchMatch[2];
      if (!this.agentNames.has(next)) {
        return {
          agentName: this.defaultAgent,
          text: "",
          immediateReply: `Agent '${next}' 不存在。发送 @list 查看可用 Agent。`,
        };
      }
      this.defaultAgent = next;
      return {
        agentName: this.defaultAgent,
        text: "",
        immediateReply: `默认 Agent 已切换为: ${this.defaultAgent}`,
      };
    }

    const routeMatch = text.match(/^@(\S+)\s*(.*)$/s);
    if (!routeMatch) {
      return { agentName: this.defaultAgent, text: inputText };
    }

    const explicitAgent = routeMatch[1];
    const rest = routeMatch[2] ?? "";

    if (!this.agentNames.has(explicitAgent)) {
      return {
        agentName: this.defaultAgent,
        text: inputText,
        immediateReply: `Agent '${explicitAgent}' 不存在，已使用默认 Agent: ${this.defaultAgent}`,
      };
    }

    return {
      agentName: explicitAgent,
      text: rest.trim(),
    };
  }
}
