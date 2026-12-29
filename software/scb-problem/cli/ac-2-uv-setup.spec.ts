import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { guardReceipt, isExistingProject, isMissingOptionalRequirements, readGuardReceipt } from "./uv-setup-policy.ts";

const addRequirements = ["add", "-r", "requirements.txt"];
const missing = "error: File not found: `requirements.txt`\n";
const uvPreamble = "Using CPython 3.12.12 interpreter at: /offline/python3.12\nCreating virtual environment at: .venv\n";
const checkedExitTwo = readGuardReceipt(guardReceipt(2), 2);

function withCopies(check: (snapshot: string, project: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), "scb-setup-policy-"));
  try {
    const snapshot = join(root, "snapshot");
    const project = join(root, "project");
    mkdirSync(snapshot);
    mkdirSync(project);
    check(snapshot, project);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("AC-2: checked uv exit 2 permits only the exact optional requirements diagnostic", () => {
  withCopies((snapshot, project) => {
    const permits = (stderr: string, args = addRequirements) =>
      isMissingOptionalRequirements(args, checkedExitTwo, Buffer.from(stderr), snapshot, project);

    expect(permits(missing)).toBe(true);
    expect(permits(uvPreamble + missing)).toBe(true);
    for (const stderr of [
      uvPreamble + "error: failed to read from file `requirements.txt`: Permission denied (os error 13)\n",
      uvPreamble + "error: Couldn't parse requirement in `requirements.txt` at position 0\n",
      "error: File not found: `other.txt`\n",
      "error: Could not install dependencies\n",
      "error: guard startup failed\n" + missing,
      missing + "error: Could not install dependencies\n",
      "Initialized project `wrong-phase`\n" + missing,
    ]) {
      expect(permits(stderr)).toBe(false);
    }
    for (const args of [
      ["init"],
      ["add", "--requirements", "requirements.txt"],
      ["add", "-r", "./requirements.txt"],
      [...addRequirements, "--offline"],
    ]) {
      expect(permits(missing, args)).toBe(false);
    }
  });
});

test("AC-2: absent, malformed, mismatched and interrupted receipts cannot excuse setup failure", () => {
  withCopies((snapshot, project) => {
    for (const [output, status] of [
      [Buffer.alloc(0), 2],
      [Buffer.from("scb-write-guard-checked\n"), 2],
      [Buffer.from("scb-write-guard-checked 02\n"), 2],
      [guardReceipt(0), 2],
      [guardReceipt(2), null],
    ] as const) {
      const receipt = readGuardReceipt(output, status);
      expect(receipt).toBeNull();
      expect(isMissingOptionalRequirements(addRequirements, receipt, Buffer.from(missing), snapshot, project))
        .toBe(false);
    }
    for (const status of [0, 1, 120]) {
      const receipt = readGuardReceipt(guardReceipt(status), status);
      expect(receipt?.status).toBe(status);
      expect(isMissingOptionalRequirements(addRequirements, receipt, Buffer.from(missing), snapshot, project))
        .toBe(false);
    }
  });
});

test("AC-2: both copies must lack the requirements entry, including dangling links", () => {
  const permits = (snapshot: string, project: string) =>
    isMissingOptionalRequirements(addRequirements, checkedExitTwo, Buffer.from(missing), snapshot, project);
  withCopies((snapshot, project) => {
    expect(permits(snapshot, join(project, "missing-project"))).toBe(false);
    const requirements = join(snapshot, "requirements.txt");
    writeFileSync(requirements, "");
    expect(permits(snapshot, project)).toBe(false);
    expect(permits(requirements, project)).toBe(false);
  });
  withCopies((snapshot, project) => {
    const requirements = join(project, "requirements.txt");
    symlinkSync("absent", requirements);
    expect(permits(snapshot, project)).toBe(false);
  });
});

test("AC-2: only a confirmed init no-op for the same project can explain exit 2", () => {
  withCopies((snapshot, project) => {
    const diagnostic = `error: Project is already initialized in \`${project}\` (\`pyproject.toml\` file exists)\n`;
    const accepts = (args = ["init"], message = diagnostic, receipt = checkedExitTwo) =>
      isExistingProject(args, receipt, Buffer.from(message), snapshot, project);
    const original = join(snapshot, "pyproject.toml");
    const copy = join(project, "pyproject.toml");
    const metadata = '[project]\nname = "example"\nversion = "1.0"\n';
    expect(accepts()).toBe(false);
    writeFileSync(copy, metadata);
    expect(accepts()).toBe(false);
    writeFileSync(original, metadata);
    expect(accepts()).toBe(true);
    for (const args of [addRequirements, ["init", "--bare"], ["run"], []]) expect(accepts(args)).toBe(false);
    for (const message of [diagnostic.replace(project, snapshot), missing, diagnostic + "error: offline\n", ""]) {
      expect(accepts(["init"], message)).toBe(false);
    }
    for (const receipt of [null, readGuardReceipt(guardReceipt(1), 1), readGuardReceipt(guardReceipt(2), 1),
      readGuardReceipt(Buffer.concat([guardReceipt(2), Buffer.from("unexpected")]), 2)]) {
      expect(accepts(["init"], diagnostic, receipt)).toBe(false);
    }
    writeFileSync(copy, metadata + "# changed\n");
    expect(accepts()).toBe(false);
    rmSync(copy);
    expect(accepts()).toBe(false);
    symlinkSync(original, copy);
    expect(accepts()).toBe(false);
  });
});
