import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const expectedProbes = [
  'gcloud auth list --filter=status:ACTIVE --format=value(status)',
  'gcloud config get project',
  'gcloud config get compute/zone',
  'gcloud billing projects describe sample-lab --format=value(billingEnabled)',
  'gcloud services list --enabled --project=sample-lab --format=json(config.name)',
  'gcloud compute zones describe us-central1-a --project=sample-lab --format=value(status)',
  'tailscale status --json'
]

export async function installTools(home: string) {
  const dir = join(home, 'tools')
  await mkdir(dir)
  const script = `#!/bin/sh
printf '%s %s\\n' "\${0##*/}" "$*" >> "$HOME/probes"
echo 'PRIVATE-ERROR user@example.invalid' >&2
case "$1:$2" in
  auth:list) [ "$FIXTURE" = 'no account' ] || echo ACTIVE ;;
  config:get)
    case "$3" in
      project) if [ "$FIXTURE" = 'no project' ]; then echo '(unset)'; else echo sample-lab; fi ;;
      compute/zone) if [ "$FIXTURE" = 'no zone' ]; then echo '(unset)'; else echo us-central1-a; fi ;;
    esac ;;
  billing:projects)
    case "$FIXTURE" in
      'billing disabled') echo False ;;
      'billing denied') exit 1 ;;
      *) echo True ;;
    esac ;;
  services:list)
    case "$FIXTURE" in
      'API disabled') echo '[]' ;;
      'bad services') echo 'PRIVATE-ERROR' ;;
      *) echo '[{"config":{"name":"compute.googleapis.com"}}]' ;;
    esac ;;
  compute:zones) if [ "$FIXTURE" = 'zone down' ]; then echo DOWN; else echo UP; fi ;;
  status:--json)
    case "$FIXTURE" in
      disconnected) echo '{"BackendState":"Stopped"}' ;;
      'bad status') echo 'PRIVATE-ERROR' ;;
      *) echo '{"BackendState":"Running","Self":{"Online":true,"DNSName":"private.example.invalid"}}' ;;
    esac ;;
  *) exit 1 ;;
esac
`
  for (const name of ['gcloud', 'tailscale']) await writeFile(join(dir, name), script, { mode: 0o700 })
  return dir
}
