import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tagDecision } from './release.mjs'

export function validateDocumentationRelease(value) {
  if (!value || typeof value !== 'object' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value.applicationVersion ?? '')) throw new Error('Versão da aplicação documentada deve ser SemVer estável.')
  if (!/^[a-f0-9]{40}$/.test(value.sourceCommit ?? '')) throw new Error('Commit de referência da documentação inválido.')
  if (!Number.isSafeInteger(value.revision) || value.revision < 1) throw new Error('Revisão documental deve ser um inteiro positivo.')
  return { ...value, tag: `docs-v${value.applicationVersion}${value.revision > 1 ? `-r${value.revision}` : ''}` }
}

export function readDocumentationRelease(cwd = process.cwd(), requireCurrent = false) {
  const release = validateDocumentationRelease(JSON.parse(readFileSync(resolve(cwd, 'docs/release.json'), 'utf8')))
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  git('merge-base', '--is-ancestor', release.sourceCommit, 'HEAD')
  const source = JSON.parse(git('show', `${release.sourceCommit}:package.json`))
  if (source.version !== release.applicationVersion) throw new Error('A versão documentada diverge do código de referência.')
  const manifest = JSON.parse(readFileSync(resolve(cwd, 'package.json'), 'utf8'))
  const current = manifest.version === release.applicationVersion
  if (requireCurrent && !current) throw new Error('Atualize a versão documentada antes de criar sua tag: a aplicação está em outra versão.')
  return { ...release, current }
}

export function ensureDocumentationTag({ cwd = process.cwd(), remote = 'origin' } = {}) {
  const release = readDocumentationRelease(cwd, true)
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  const commit = git('rev-parse', 'HEAD')
  const { tag } = release
  const refs = git('ls-remote', remote, `refs/tags/${tag}`, `refs/tags/${tag}^{}`)
    .split('\n').filter(Boolean).map(line => line.split(/\s+/))
  const existing = refs.find(([, ref]) => ref.endsWith('^{}'))?.[0] ?? refs[0]?.[0]
  const decision = tagDecision(existing, commit)
  if (decision === 'create') {
    if (git('tag', '--list', tag) && git('rev-parse', `${tag}^{commit}`) !== commit) throw new Error('Tag documental local divergente; nenhuma tag será substituída.')
    if (!git('tag', '--list', tag)) git('tag', tag, commit)
    git('push', remote, `refs/tags/${tag}:refs/tags/${tag}`)
  }
  return { ...release, commit, decision }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2] ?? 'check'
  if (!['check', 'tag'].includes(mode)) throw new Error('Use check ou tag para a documentação.')
  const result = mode === 'tag' ? ensureDocumentationTag() : readDocumentationRelease()
  if (!result.current) console.warn(`Documentação em ${result.applicationVersion}; a aplicação tem outra versão. Revise os documentos.`)
  console.log(JSON.stringify(result))
}
