const providers = new Set(["openai-codex", "openai"]);
const models = new Set(["gpt-6-sol", "gpt-6.2-sol", "gpt-6.2-astra"]);
const toolNames = new Set([
  "shell", "exec_command", "read_file", "write_file", "edit_file", "apply_patch",
  "list_directory", "grep", "glob", "close_agent", "request_user_input", "send_input",
  "spawn_agent", "update_plan", "wait", "web_fetch", "shell_command",
]);
const reasoningEfforts = new Set(["none", "minimal", "low", "medium", "high", "xhigh"]);

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function allowed(value: unknown, choices: ReadonlySet<string>): string | null {
  return typeof value === "string" && choices.has(value) ? value : null;
}

const doerPromptPrefix = "Goal: Implement one supplied task\nRun ID: petri\n\n\n";

function isExpectedPrompt(text: string, authored: string): boolean {
  const body = text.startsWith(doerPromptPrefix) ? text.slice(doerPromptPrefix.length) : text;
  return body.startsWith(authored) && !/[^\n]/u.test(body.slice(authored.length));
}

export function projectRuntimeEvents(text: string, runId: string, authoredPrompt: string | null) {
  let sessionCount = 0;
  let provider: string | null = null;
  let model: string | null = null;
  let effectivePrompt: string | null = null;
  let sawFirstInput = false;
  const tools = new Set<string>();
  let offeredTools: Set<string> | null = null;
  let sawRoutePlan = false;
  let requestedEffort: string | null = null;
  let sawDoerRecord = false;

  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    let envelope: unknown;
    try {
      envelope = JSON.parse(line);
    } catch {
      return null;
    }
    if (field(envelope, "run_id") !== runId || field(envelope, "kind") !== "petri") continue;

    const item = field(envelope, "item");
    const subject = field(item, "subject");
    const node = field(subject, "node");
    if ((node !== "doer" && field(node, "name") !== "doer") || field(subject, "attempt") !== 1) continue;
    sawDoerRecord = true;
    const body = field(field(item, "record"), "body");
    const custom = field(field(body, "ev"), "custom");
    const customKind = field(custom, "kind");
    if (customKind === "attractor.tools") {
      const reportedTools = field(custom, "tools");
      if (Array.isArray(reportedTools)) {
        offeredTools ??= new Set<string>();
        for (const reported of reportedTools) {
          const name = allowed(field(reported, "name"), toolNames);
          if (name !== null) offeredTools.add(name);
        }
      }
    }
    if (customKind === "attractor.fallback.plan" && !sawRoutePlan) {
      sawRoutePlan = true;
      const routes = field(custom, "routes");
      if (Array.isArray(routes)) {
        requestedEffort = allowed(field(routes[0], "reasoning_effort"), reasoningEfforts);
      }
    }

    const event = field(field(custom, "event"), "event");

    const session = field(event, "SessionStarted");
    if (session !== undefined) {
      sessionCount++;
      if (sessionCount === 1) {
        provider = allowed(field(session, "provider"), providers);
        model = allowed(field(session, "model"), models);
      }
    }

    const input = field(event, "UserInput");
    if (sessionCount === 1 && !sawFirstInput && input !== undefined) {
      sawFirstInput = true;
      const prompt = field(input, "text");
      if (authoredPrompt !== null && typeof prompt === "string" && isExpectedPrompt(prompt, authoredPrompt)) {
        effectivePrompt = prompt;
      }
    }

    const tool = allowed(field(field(event, "ToolCallStarted"), "tool_name"), toolNames);
    if (tool !== null) tools.add(tool);
  }

  if (!sawDoerRecord) return null;
  return {
    provider: sessionCount === 1 ? provider : null,
    model: sessionCount === 1 ? model : null,
    effectivePrompt: sessionCount === 1 ? effectivePrompt : null,
    tools: tools.size === 0 ? null : [...tools].sort(),
    offeredTools: offeredTools === null ? null : [...offeredTools].sort(),
    requestedEffort,
  };
}
