import { lstatSync } from "node:fs";
import { join } from "node:path";

export function guardReceipt(status: number): Buffer {
  return Buffer.from(`scb-write-guard-checked ${status}\n`);
}

export function readGuardReceipt(output: Buffer, guardStatus: number | null) {
  if (guardStatus === null) return null;
  const expected = guardReceipt(guardStatus);
  return output.subarray(0, expected.length).equals(expected)
    ? { status: guardStatus, stdout: output.subarray(expected.length) }
    : null;
}

export function isRequirementsAdd(args: readonly string[]): boolean {
  return args.length === 3 && args[0] === "add" && args[1] === "-r" && args[2] === "requirements.txt";
}

function requirementsAbsent(directory: string): boolean {
  try {
    if (!lstatSync(directory).isDirectory()) return false;
  } catch {
    return false;
  }
  try {
    lstatSync(join(directory, "requirements.txt"));
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT";
  }
}

function isMissingRequirementsDiagnostic(stderr: string): boolean {
  const missing = "error: File not found: `requirements.txt`\n";
  if (stderr === missing) return true;
  const [interpreter, environment, ...diagnostic] = stderr.split("\n");
  return /^Using CPython 3\.12\.\d+ interpreter at: \/[^\x00-\x1f\x7f]+$/.test(interpreter)
    && environment === "Creating virtual environment at: .venv"
    && diagnostic.join("\n") === missing;
}

export function isMissingOptionalRequirements(
  args: readonly string[],
  receipt: ReturnType<typeof readGuardReceipt>,
  stderr: Buffer,
  snapshot: string,
  project: string,
): boolean {
  return receipt?.status === 2
    && isRequirementsAdd(args)
    && isMissingRequirementsDiagnostic(stderr.toString("utf8"))
    && requirementsAbsent(snapshot)
    && requirementsAbsent(project);
}
