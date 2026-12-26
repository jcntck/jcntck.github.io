import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const deliveryTools = new Set([
  'scripts/delivery.mjs',
  'scripts/delivery.test.mjs',
  'scripts/docs-release.mjs',
  'scripts/docs-release.test.mjs',
])

// Unknown paths require application validation/deployment. Infrastructure-only
// updates do not republish an unchanged application under its existing tag.
export function classifyChanges(paths) {
  const application = paths.some(path => !(
    path === '.release.json' ||
    path.startsWith('docs/') ||
    path.startsWith('openspec/') ||
    path.startsWith('.github/workflows/') ||
    (!path.includes('/') && path.endsWith('.md')) ||
    deliveryTools.has(path)
  ))
  return { application, documentation: paths.includes('docs/release.json') }
}

export function classifyPush({ before, after, cwd = process.cwd() }) {
  if (!/^[a-f0-9]{40}$/.test(before ?? '') || !/^[a-f0-9]{40}$/.test(after ?? '')) throw new Error('SHAs do push inválidos.')
  if (/^0+$/.test(before)) return { application: true, documentation: false }
  const paths = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', before, after], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).split('\0').filter(Boolean)
  return classifyChanges(paths)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const scope = process.env.DELIVERY_EVENT === 'workflow_dispatch'
    ? { application: true, documentation: false }
    : process.env.DELIVERY_EVENT === 'push'
      ? classifyPush({ before: process.env.BEFORE_SHA, after: process.env.AFTER_SHA })
      : (() => { throw new Error('Evento de entrega inválido.') })()
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `application=${scope.application}\ndocumentation=${scope.documentation}\n`)
  console.log(JSON.stringify(scope))
}
