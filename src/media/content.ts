import { ChatContentPart } from "../types.js";

export function rewriteUserContentText(content: string | ChatContentPart[], nextText: string): string | ChatContentPart[] {
  if (typeof content === "string") {
    return nextText;
  }

  const withoutText = content.filter((part) => part.type !== "text");

  if (!nextText.trim()) {
    return withoutText.length > 0 ? withoutText : "";
  }

  return [{ type: "text", text: nextText }, ...withoutText];
}
