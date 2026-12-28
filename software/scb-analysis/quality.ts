type Report = Record<string, unknown>;

export const scorer = {
  tool: "scb-check",
  version: "0.1.3",
  options: ["check", "--report", "--include-all"],
  scope: "graded source tree",
} as const;

export function compatibleScorer(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const info = value as Report;
  return info.tool === scorer.tool && info.version === scorer.version &&
    JSON.stringify(info.options) === JSON.stringify(scorer.options);
}

function count(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
}

function fraction(n: unknown): n is number {
  return typeof n === "number" && n >= 0 && n <= 1;
}

export function unavailableQuality(reason: string) {
  return { erosion: null, verbosity: null, astGrep: null, clone: null, unavailable: reason };
}

export function qualityMetrics(report: Report | null, diagnostics: string | null) {
  if (!report) return unavailableQuality("Missing or invalid quality report.");
  const { files_scanned: files, total_loc: lines, erosion, verbosity,
    ast_grep_flagged_loc: ast, clone_loc: clones, verbosity_flagged_loc: flagged } = report;
  if (!count(files) || !files || !count(lines) || !fraction(erosion) || !fraction(verbosity) ||
      !count(ast) || !count(clones) || !count(flagged) || flagged > lines ||
      Math.max(ast, clones) > flagged || Math.abs(verbosity - (lines ? flagged / lines : 0)) > 1e-9) {
    return unavailableQuality("Invalid or incomplete scb-check measurements.");
  }
  if (diagnostics === null) return unavailableQuality("Missing scorer diagnostics.");
  const clone = lines ? clones / lines : null;
  if (diagnostics.trim()) {
    if (diagnostics.trim().split("\n").every(line => /ast-grep|rules file missing/i.test(line))) {
      return { erosion, clone, verbosity: null, astGrep: null, unavailable: "AST-Grep scan degraded." };
    }
    return unavailableQuality("Unexpected scorer diagnostics.");
  }
  return { erosion, verbosity, astGrep: lines ? ast / lines : null, clone, unavailable: null };
}

export function checkpointQuality(metadata: Report | null, report: Report | null, diagnostics: string | null) {
  if (!metadata) return unavailableQuality("No scoring measurement.");
  if (!compatibleScorer(metadata) || metadata.scope !== scorer.scope) {
    return unavailableQuality("Incompatible scorer, options or scope.");
  }
  return qualityMetrics(report, diagnostics);
}

export function summarizeQuality(rows: { correctness: { kind: string }; quality: ReturnType<typeof checkpointQuality> }[]) {
  const normal = rows.filter(row => row.correctness.kind === "normal");
  function stats(metric: "erosion" | "verbosity" | "astGrep" | "clone") {
    const values = normal.map(row => row.quality[metric]).filter(n => n !== null);
    const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    return { mean, count: values.length };
  }
  return {
    scorer, units: "fractions", normalCheckpoints: normal.length,
    erosion: stats("erosion"), verbosity: stats("verbosity"), astGrep: stats("astGrep"), clone: stats("clone"),
  };
}
