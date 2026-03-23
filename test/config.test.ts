import test from "node:test";
import assert from "node:assert/strict";
import { parseConfig } from "../src/config.js";

function withCleanDefaultEnv<T>(fn: () => T): T {
  const prev = process.env.OPENWEIXIN_DEFAULT_AGENT;
  delete process.env.OPENWEIXIN_DEFAULT_AGENT;
  try {
    return fn();
  } finally {
    if (prev === undefined) {
      delete process.env.OPENWEIXIN_DEFAULT_AGENT;
    } else {
      process.env.OPENWEIXIN_DEFAULT_AGENT = prev;
    }
  }
}

test("supports quick preset agent flags", () => {
  const config = withCleanDefaultEnv(() => parseConfig(["node", "openweixin", "--codex"]));
  assert.equal(config.agents.length, 1);
  assert.equal(config.agents[0].name, "codex");
  assert.equal(config.agents[0].baseUrl, "http://127.0.0.1:8787/v1");
  assert.equal(config.defaultAgent, "codex");
});

test("quick preset accepts custom url", () => {
  const config = withCleanDefaultEnv(() => parseConfig(["node", "openweixin", "--gemini", "http://127.0.0.1:9999/v1"]));
  assert.equal(config.agents[0].name, "gemini");
  assert.equal(config.agents[0].baseUrl, "http://127.0.0.1:9999/v1");
  assert.equal(config.defaultAgent, "gemini");
});

test("keeps explicit agent over duplicate preset name", () => {
  const config = withCleanDefaultEnv(() => parseConfig([
    "node",
    "openweixin",
    "--agent",
    "codex=http://127.0.0.1:7001/v1",
    "--codex",
  ]));
  assert.equal(config.agents.length, 1);
  assert.equal(config.agents[0].baseUrl, "http://127.0.0.1:7001/v1");
  assert.equal(config.defaultAgent, "codex");
});
