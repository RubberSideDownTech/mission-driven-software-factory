import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  chmodSync, closeSync, copyFileSync, mkdirSync, openSync, readSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { beneath, regularFile, requireDirectory } from "./handoff";
import { RequestError, type TaskRequest } from "./request";

const chunkSize = 1024 * 1024;

class Transfer {
  readonly #remote = `/tmp/plain-doer-${randomBytes(16).toString("hex")}`;

  private constructor(
    readonly archive: string,
    readonly digest: string,
    readonly chunks: number,
  ) {}

  get remote(): string {
    return this.#remote;
  }

  static fromArchive(archive: string): Transfer {
    const hash = createHash("sha256");
    let chunks = 0;
    for (const bytes of chunksOf(archive)) {
      hash.update(bytes);
      chunks++;
    }
    if (!Number.isSafeInteger(chunks) || chunks < 1) {
      throw new RequestError("Staged input archive has an invalid chunk count");
    }
    return new Transfer(archive, hash.digest("hex"), chunks);
  }
}

export type { Transfer };

function copyFile(from: string, to: string): void {
  const stat = regularFile(from);
  copyFileSync(from, to);
  chmodSync(to, 0o600 | (stat.mode & 0o111));
}

const stageEntries = `
destination=$1
shift
for input do
  output="$destination/$input"
  if [ -d "$input" ]; then
    mkdir -m 700 -- "$output"
  else
    mode=$(stat -c %a -- "$input")
    install -m "$(printf '%o' "$((0600 | (0$mode & 0111)))")" -- "$input" "$output"
  fi
done
`;

function copyTree(from: string, to: string, env: NodeJS.ProcessEnv): void {
  requireDirectory(from);
  const checked = spawnSync("find", [
    "-P", ".", "-mindepth", "1", "!", "-type", "d",
    "!", "(", "-type", "f", "-links", "1", ")", "-printf", "x", "-quit",
  ], {
    cwd: from, env, stdio: ["ignore", "pipe", "ignore"], timeout: 60_000, killSignal: "SIGKILL",
  });
  if (checked.error || checked.signal || checked.status !== 0) {
    throw new RequestError("Cannot validate the declared input tree");
  }
  if (checked.stdout.length !== 0) throw new RequestError("Expected a regular, unlinked input file");

  const staged = spawnSync("find", [
    "-P", ".", "-mindepth", "1", "-exec", "/bin/sh", "-eu", "-c",
    stageEntries, "plain-doer-stage-tree", to, "{}", "+",
  ], {
    cwd: from, env, stdio: "ignore", timeout: 60_000, killSignal: "SIGKILL",
  });
  if (staged.error || staged.signal || staged.status !== 0) {
    throw new RequestError("Cannot stage the declared input tree");
  }
}

function* chunksOf(file: string): Generator<Buffer> {
  const fd = openSync(file, "r");
  const bytes = Buffer.alloc(chunkSize);
  try {
    while (true) {
      let filled = 0;
      while (filled < bytes.length) {
        const n = readSync(fd, bytes, filled, bytes.length - filled, null);
        if (n === 0) break;
        filled += n;
      }
      if (filled === 0) return;
      yield bytes.subarray(0, filled);
    }
  } finally {
    closeSync(fd);
  }
}

export function prepareTransfer(
  root: string, request: TaskRequest, staging: string, env: NodeJS.ProcessEnv,
): Transfer {
  const inputs = join(staging, "inputs");
  mkdirSync(inputs, { mode: 0o700 });
  for (const dir of [".plain-doer", "assets", "source"]) {
    mkdirSync(join(inputs, dir), { mode: 0o700 });
  }
  copyFile(beneath(root, request.requirements), join(inputs, ".plain-doer", "task.md"));
  copyTree(beneath(root, request.assets), join(inputs, "assets"), env);
  if (request.startingFiles !== null) {
    copyTree(beneath(root, request.startingFiles), join(inputs, "source"), env);
  }
  const archive = join(staging, "task.tar");
  const tarEnv = { ...env };
  delete tarEnv.TAR_OPTIONS;
  const tar = spawnSync("tar", ["-cf", archive, "--", ".plain-doer", "assets", "source"], {
    cwd: inputs, env: tarEnv, stdio: "ignore", timeout: 60_000, killSignal: "SIGKILL",
  });
  if (tar.error || tar.signal || tar.status !== 0) throw new RequestError("Cannot package the declared task inputs");

  return Transfer.fromArchive(archive);
}

export function receivingSeed({ remote, digest, chunks }: Transfer): string {
  return `set -eu
umask 077
inbox='${remote}'
mkdir -p -- "$inbox"
test ! -L "$inbox"
chmod 700 "$inbox"
trap 'rm -rf -- "$inbox"' EXIT
trap 'exit 1' HUP INT TERM
i=0
while [ "$(cat "$inbox/ready" 2>/dev/null || true)" != '${digest}' ]; do
  if [ "$i" -ge 180 ]; then echo 'Task upload did not arrive' >&2; exit 1; fi
  sleep 1
  i=$((i + 1))
done
i=0
while [ "$i" -lt ${chunks} ]; do
  cat -- "$inbox/chunk-$i"
  i=$((i + 1))
done > "$inbox/task.tar"
printf '%s  %s\\n' '${digest}' "$inbox/task.tar" | sha256sum -c -
tar -xf "$inbox/task.tar" --no-same-owner
`;
}

export function uploadTransfer(
  transfer: Transfer, staging: string, send: (local: string, remote: string) => void,
): void {
  const chunk = join(staging, "chunk");
  let i = 0;
  for (const bytes of chunksOf(transfer.archive)) {
    writeFileSync(chunk, bytes, { mode: 0o600 });
    send(chunk, `${transfer.remote}/chunk-${i++}`);
  }
  if (i !== transfer.chunks) throw new RequestError("Staged input archive changed");
  const marker = join(staging, "ready");
  writeFileSync(marker, `${transfer.digest}\n`, { mode: 0o600, flag: "wx" });
  send(marker, `${transfer.remote}/ready`);
}
