export class InvalidTimeSetting extends Error {}

export function allowedMs(deadline: number, maximum: number) {
  const remaining = Math.floor(deadline - performance.now());
  if (remaining < 1) throw new Error("Run hard limit reached");
  return Math.min(maximum, remaining);
}

const stageMax = 86_400;
const runMax = 2_000_000;

const experimentDefaults = {
  run: 86_400, implementation: 300, grading: 420, implementationOverhead: 900, gradingOverhead: 600,
} as const;

export function resolveTimeSettings(env: NodeJS.ProcessEnv, defaults: Partial<Record<keyof typeof experimentDefaults, number>> = experimentDefaults) {
  function seconds(name: string, declared: number | null, maximum: number, minimum = 1) {
    const value = env[name];
    if (value !== undefined && !/^[1-9][0-9]*$/u.test(value)) throw new InvalidTimeSetting(`Invalid ${name}: use whole seconds`);
    const effective = value === undefined ? declared : Number(value);
    if (effective !== null && !(effective >= minimum && effective <= maximum)) {
      throw new InvalidTimeSetting(`Invalid ${name}: expected ${minimum}–${maximum} seconds`);
    }
    return { name, defaultSeconds: declared, seconds: effective, overridden: value !== undefined };
  }

  function limit(name: string, declared: number | null, maximum: number, minimum = 1) {
    const setting = seconds(name, declared, maximum, minimum);
    if (setting.seconds === null) throw new Error(`Missing required ${name}`);
    return { ...setting, seconds: setting.seconds };
  }

  const settings = {
    targets: {
      run: seconds("SCB_RUN_TARGET_SECONDS", null, runMax),
      implementation: seconds("SCB_IMPLEMENTATION_TARGET_SECONDS", null, runMax),
      grading: seconds("SCB_GRADING_TARGET_SECONDS", null, runMax),
    },
    limits: {
      run: limit("SCB_RUN_LIMIT_SECONDS", defaults.run ?? null, runMax),
      implementation: limit("SCB_DOER_LIMIT_SECONDS", defaults.implementation ?? null, stageMax),
      grading: limit("SCB_GRADE_LIMIT_SECONDS", defaults.grading ?? null, stageMax),
      implementationOverhead: limit("SCB_DOER_OVERHEAD_SECONDS", defaults.implementationOverhead ?? null, 3600, 900),
      gradingOverhead: limit("SCB_GRADE_OVERHEAD_SECONDS", defaults.gradingOverhead ?? null, 3600, 600),
    },
  };
  const names = [...Object.values(settings.targets), ...Object.values(settings.limits)].map(item => item.name);
  for (const name of Object.keys(env)) {
    if (/^SCB_.*_SECONDS$/u.test(name) && !names.includes(name)) throw new InvalidTimeSetting("Unknown time setting " + name);
  }
  return settings;
}

export type Settings = ReturnType<typeof resolveTimeSettings>;
export type Stage = "implementation" | "grading";

export function stageWindow(settings: Settings, stage: Stage, elapsedMs: number) {
  const { limits } = settings;
  const requested = limits[stage].seconds;
  const overhead = stage === "implementation" ? limits.implementationOverhead.seconds : limits.gradingOverhead.seconds;
  const remaining = Math.floor(limits.run.seconds - elapsedMs / 1000);
  const reserve = stage === "implementation" ? 120 : 150;
  const seconds = Math.min(requested, remaining - overhead - reserve);
  if (seconds < 1) throw new Error("Run hard limit leaves insufficient time for work, overhead and cleanup");
  return {
    seconds, overhead, reserve, shortenedBy: seconds < requested ? "run hard limit" : null,
    controllerMs: (seconds + overhead + (stage === "grading" ? 120 : 0)) * 1000,
  };
}

export function graderLimits(env: NodeJS.ProcessEnv) {
  const selected = env.SCB_GRADE_LIMIT_SECONDS !== undefined || env.SCB_GRADE_OVERHEAD_SECONDS !== undefined;
  if (!selected) return { selected, execution: 420, node: 550, controller: 600 };
  if (!env.SCB_GRADE_LIMIT_SECONDS || !env.SCB_GRADE_OVERHEAD_SECONDS) {
    throw new Error("Incomplete isolated grading limits");
  }
  const { limits } = resolveTimeSettings(env);
  const execution = limits.grading.seconds;
  return { selected, execution, node: execution + 450, controller: execution + limits.gradingOverhead.seconds };
}

export type Window = ReturnType<typeof stageWindow>;

export function deviation(elapsedMs: number, target: { seconds: number | null }) {
  return target.seconds === null ? null : elapsedMs - target.seconds * 1000;
}

export type Timing = {
  window: Window;
  startedAtMs: number;
  elapsedMs: number | null;
  deviationMs: number | null;
};

export function beginStage(settings: Settings, stage: Stage, elapsedMs: number): Timing {
  return {
    window: stageWindow(settings, stage, elapsedMs),
    startedAtMs: elapsedMs, elapsedMs: null, deviationMs: null,
  };
}

export function endStage(settings: Settings, stage: Stage, timing: Timing, elapsedMs: number) {
  timing.elapsedMs = elapsedMs - timing.startedAtMs;
  timing.deviationMs = deviation(timing.elapsedMs, settings.targets[stage]);
}

const gradeDeadlines = ["installation", "transfer", "evaluation and scoring", "workflow wait", "collection", "startup"] as const;

export class GradeDeadline extends Error {
  readonly exitCode: number;

  constructor(stage: typeof gradeDeadlines[number]) {
    super("Grader " + stage + " deadline reached");
    this.exitCode = 70 + gradeDeadlines.indexOf(stage);
  }

  static fromExit(code: number | null) {
    const stage = code === null ? undefined : gradeDeadlines[code - 70];
    return stage && new GradeDeadline(stage);
  }
}
