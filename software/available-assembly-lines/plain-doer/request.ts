export class RequestError extends Error {}

export const launchDirectory = ".plain-doer-launch";
export const failureEvidence = "plain-doer-failure/";
export const outputDirectory = "plain-doer-output";

export const reservedInputRoots = [
  "request.json", "result.json", launchDirectory, failureEvidence.slice(0, -1),
] as const;
const reserved = new Set<string>(reservedInputRoots);

class TaskRequest {
  readonly #validated = true;

  constructor(
    readonly version: 1,
    readonly attemptId: string,
    readonly requirements: string,
    readonly assets: string,
    readonly startingFiles: string | null,
  ) {
    Object.freeze(this);
  }
}

export type { TaskRequest };

export type FailureResult = {
  version: 1;
  attemptId: string;
  status: "failed";
  reason: string;
  snapshot: null;
  evidence: typeof failureEvidence;
};

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new RequestError("request.json must contain one v1 request object");
  }
  return value as Record<string, unknown>;
}

export function attemptIdentity(value: unknown): string {
  const { version, attemptId } = object(value);
  if (version !== 1 || typeof attemptId !== "string" || attemptId.trim() === "") {
    throw new RequestError("request.json requires version 1 and a nonblank attemptId");
  }
  return attemptId;
}

function relativePath(value: unknown, name: string, directory: boolean): string {
  if (typeof value !== "string" || /[\\\u0000-\u001f]/u.test(value)) {
    throw new RequestError(`${name} must be a relative path inside the attempt`);
  }
  const path = directory ? value.replace(/\/$/u, "") : value;
  const parts = path.split("/");
  if (parts.some(part => part === "" || part === "." || part === "..")
      || reserved.has(parts[0]!)) {
    throw new RequestError(`${name} must be a relative path inside the attempt`);
  }
  return path;
}

export function parseRequest(value: unknown): TaskRequest {
  const attemptId = attemptIdentity(value);
  const request = object(value);
  const keys = ["version", "attemptId", "requirements", "assets", "startingFiles"];
  if (Object.keys(request).length !== keys.length
      || !keys.every(key => Object.hasOwn(request, key))) {
    throw new RequestError("request.json must contain only the five v1 request fields");
  }
  const requirements = relativePath(request.requirements, "requirements", false);
  const assets = relativePath(request.assets, "assets", true);
  const startingFiles = request.startingFiles === null
    ? null : relativePath(request.startingFiles, "startingFiles", true);
  const paths = startingFiles === null ? [requirements, assets] : [requirements, assets, startingFiles];
  if (paths.some((path, i) => paths.slice(i + 1).some(other =>
    path === other || path.startsWith(`${other}/`) || other.startsWith(`${path}/`)))) {
    throw new RequestError("requirements, assets and startingFiles must not overlap");
  }
  return new TaskRequest(1, attemptId, requirements, assets, startingFiles);
}

export function failureResult(attemptId: string, reason: string): FailureResult {
  return { version: 1, attemptId, status: "failed", reason, snapshot: null, evidence: failureEvidence };
}
