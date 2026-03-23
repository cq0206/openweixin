import test from "node:test";
import assert from "node:assert/strict";
import { AgentRouter } from "../src/router.js";

test("routes plain text to default agent", () => {
  const router = new AgentRouter(["a", "b"], "a");
  const result = router.resolve("hello");
  assert.equal(result.agentName, "a");
  assert.equal(result.text, "hello");
});

test("routes @agent prefix to explicit agent", () => {
  const router = new AgentRouter(["a", "b"], "a");
  const result = router.resolve("@b summarize this");
  assert.equal(result.agentName, "b");
  assert.equal(result.text, "summarize this");
});

test("supports @list and switch commands", () => {
  const router = new AgentRouter(["a", "b"], "a");

  const list = router.resolve("@list");
  assert.ok(list.immediateReply?.includes("当前默认: a"));

  const switchResult = router.resolve("@切换 b");
  assert.ok(switchResult.immediateReply?.includes("b"));
  assert.equal(router.getDefaultAgent(), "b");
});

