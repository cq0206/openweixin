import { ChatMessage } from "../types.js";

export class ConversationMemory {
  private readonly buckets = new Map<string, ChatMessage[]>();

  get(key: string): ChatMessage[] {
    return this.buckets.get(key) ?? [];
  }

  append(key: string, maxSize: number, ...messages: ChatMessage[]): ChatMessage[] {
    const prev = this.get(key);
    const next = [...prev, ...messages];
    const clipped = next.slice(Math.max(0, next.length - maxSize));
    this.buckets.set(key, clipped);
    return clipped;
  }

  clear(key: string): void {
    this.buckets.delete(key);
  }
}
