function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function fields(value: unknown, keys: string[]): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.prototype.propertyIsEnumerable.call(value, key));
}

export function validAssessment(result: unknown, evidenceField: 'evidence' | 'mismatch') {
  if (fields(result, ['verdict']) && result.verdict === 'PASSED') return true;
  if (fields(result, ['incomplete']) && nonempty(result.incomplete)) return true;
  if (!fields(result, ['verdict', 'findings']) || result.verdict !== 'FAILED' || !Array.isArray(result.findings) || !result.findings.length) return false;
  if (Object.getPrototypeOf(result.findings) !== Array.prototype || Reflect.ownKeys(result.findings).length !== result.findings.length + 1) return false;
  for (let i = 0; i < result.findings.length; i++) {
    const f = result.findings[i];
    if (!fields(f, ['requirement', evidenceField, 'change']) || !nonempty(f.requirement) || !nonempty(f[evidenceField]) || !nonempty(f.change)) return false;
  }
  return true;
}
