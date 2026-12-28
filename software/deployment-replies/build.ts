import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const [arm, edit = 'control'] = process.argv.slice(2)
if (!['original', 'plain', 'effect'].includes(arm)) throw Error('Choose original, plain or effect')
const here = import.meta.dirname
const original = join(here, '../factory-deployment')
const root = mkdtempSync(join(tmpdir(), 'replies-'))
const client = join(root, 'software/factory-deployment')
mkdirSync(client, { recursive: true })
copyFileSync(join(here, '../../factory'), join(root, 'factory'))
for (const name of ['cli.ts', 'doctor.ts', 'report.ts', 'tsconfig.json', 'usage.txt', 'command-tests']) {
  cpSync(join(original, name), join(client, name), { recursive: true })
}
symlinkSync(join(here, '../node_modules'), join(root, 'software/node_modules'))
if (arm === 'effect') symlinkSync(join(here, 'node_modules'), join(root, 'node_modules'))

function change(file: string, before: string, after: string) {
  const path = join(client, file)
  const source = readFileSync(path, 'utf8')
  if (source.split(before).length !== 2) throw Error('Expected one occurrence: ' + before)
  writeFileSync(path, source.replace(before, () => after))
}

if (arm !== 'original') {
  copyFileSync(join(here, 'report.ts'), join(client, 'report.ts'))
  copyFileSync(join(here, arm + '.ts'), join(client, 'operation.ts'))
  change('command-tests/steps.ts', '`${component}/report.ts`', '`${component}/report.ts`, `${component}/operation.ts`')
  change('cli.ts', 'import { identifier, report,', "import { query } from './operation.ts'\nimport { identifier,")
  change('cli.ts', 'console.log(report(request, await exchange(path, request)))',
    `const text = await query(request, selected => exchange(path, selected))
    if (text === undefined) throw Error()
    console.log(text)`)
}

switch (edit) {
  case 'control': break
  case 'references':
    change('report.ts', arm === 'original'
      ? "if (observed.state === 'verified' && !resources?.length) throw Error()"
      : 'if (!references(resources)) return', '')
    break
  case 'submitted': {
    const fields = arm === 'original' ? '' : ', resources'
    change('report.ts', "state === 'accepted') return { result, state" + fields + ' }',
      "state === 'accepted') return { result, state: 'running'" + fields + ' }')
    break
  }
  case 'id':
    change('report.ts', 'id !== request.id || ', '')
    break
  case 'zero':
    change('report.ts', "monthlyUsd === null ? 'unknown'", "monthlyUsd === null ? 'USD 0'")
    break
  case 'labels':
    change('report.ts', 'Target: ${target} | Release: ${release}', 'Target: ${release} | Release: ${target}')
    break
  case 'service':
    if (arm === 'original') throw Error('No service parameter in original')
    if (arm === 'plain') change('operation.ts', 'await read(request, exchange)', 'await read(request)')
    else change('operation.ts', 'Effect.provideService(read(request), Pipeline, exchange)', 'read(request)')
    break
  case 'failure':
    if (arm === 'original') throw Error('No explicit failure type in original')
    if (arm === 'plain') change('operation.ts', 'Promise<Report | Failure>', 'Promise<Report>')
    else change('operation.ts', 'Effect.Effect<Report, Failure, Pipeline>', 'Effect.Effect<Report, never, Pipeline>')
    break
  default: throw Error('Unknown edit: ' + edit)
}
console.log(root)
