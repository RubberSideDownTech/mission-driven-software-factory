import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { matchesSmokeOutput } from "../verify-output";

test("AC-1: only the fixed public bytes match", () => {
  expect(matchesSmokeOutput(Buffer.from("hello\n"))).toBe(true);
  for (const altered of ["", "hello", "hello\r\n", "hello\n\n", "Hello\n", "hello\n\0"]) {
    expect(matchesSmokeOutput(Buffer.from(altered))).toBe(false);
  }
});

test("AC-1: the workflow requests only the blocked-network transfer and artifact", () => {
  const config = Bun.TOML.parse(readFileSync(new URL("../workflow.toml", import.meta.url), "utf8"));
  expect(config).toEqual({
    _version: 1,
    workflow: { graph: "transfer.fabro" },
    run: {
      environment: { id: "transfer-smoke" },
      clone: { enabled: false },
      run_branch: { enabled: false },
      artifacts: { include: ["output.txt"] },
    },
    environments: {
      "transfer-smoke": {
        provider: "daytona",
        network: { mode: "block" },
        lifecycle: { preserve: false, stop_on_terminal: true },
      },
    },
  });
});
