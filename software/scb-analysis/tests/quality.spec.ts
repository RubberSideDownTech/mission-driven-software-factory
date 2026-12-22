import { expect, test } from "bun:test";
import { checkpointQuality, qualityMetrics, scorer } from "../quality";

const report = {
  files_scanned: 1, total_loc: 10, erosion: 0.5, verbosity: 0.4,
  ast_grep_flagged_loc: 3, clone_loc: 2, verbosity_flagged_loc: 4,
};

test("AC-5: separate AST-Grep and clone counts can overlap", () => {
  expect(qualityMetrics(report, "")).toEqual({
    erosion: 0.5, verbosity: 0.4, astGrep: 0.3, clone: 0.2, unavailable: null,
  });
});

test("AC-5: reject missing counts, impossible ratios and unverifiable diagnostics", () => {
  for (const example of [{}, { ...report, clone_loc: null }, { ...report, verbosity: 0.3 },
    { ...report, erosion: 1.1 }, { ...report, ast_grep_flagged_loc: 11 }]) {
    expect(qualityMetrics(example, "").unavailable).toBeTruthy();
  }
  for (const diagnostics of [null, "failed to parse ast-grep output", "warning: cannot parse file"]) {
    expect(qualityMetrics(report, diagnostics).verbosity).toBeNull();
  }
});

test("AC-5: incompatible scoring definitions cannot enter means", () => {
  for (const change of [{ version: "other" }, { scope: "tests" }, { options: ["check"] }]) {
    expect(checkpointQuality({ ...scorer, ...change }, report, "").erosion).toBeNull();
  }
});
