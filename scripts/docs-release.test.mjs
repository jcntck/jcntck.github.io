import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ensureDocumentationTag, readDocumentationRelease, validateDocumentationRelease } from './docs-release.mjs'

test('tag documental acompanha a aplicação e rejeita versão ou referência inválidas', () => {
  const value = { applicationVersion: '0.6.2', revision: 1, sourceCommit: 'a'.repeat(40) }
  assert.equal(validateDocumentationRelease(value).tag, 'docs-v0.6.2')
  assert.equal(validateDocumentationRelease({ ...value, revision: 2 }).tag, 'docs-v0.6.2-r2')
  for (const version of ['', '01.0.0', '0.6.2-next', '$(command)', null]) {
    assert.throws(() => validateDocumentationRelease({ ...value, applicationVersion: version }), /SemVer/)
  }
  assert.throws(() => validateDocumentationRelease({ ...value, sourceCommit: 'main' }), /inválido/)
  for (const revision of [undefined, 0, -1, 1.5, '2', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => validateDocumentationRelease({ ...value, revision }), /inteiro positivo/)
  }
})

function fixture(context) {
  const root = mkdtempSync(join(tmpdir(), 'my-hub-docs-tags-'))
  context.after(() => rmSync(root, { recursive: true, force: true }))
  const run = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  run(root, 'init', '--bare', 'remote.git'); run(root, 'init', 'checkout')
  const cwd = join(root, 'checkout')
  const git = (...args) => run(cwd, ...args)
  git('config', 'user.name', 'Documentation test'); git('config', 'user.email', 'docs@example.invalid')
  git('remote', 'add', 'origin', join(root, 'remote.git'))
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ version: '0.6.2' }))
  git('add', '.'); git('commit', '-m', 'application baseline')
  const sourceCommit = git('rev-parse', 'HEAD')
  git('tag', 'v0.6.2'); git('push', 'origin', 'refs/tags/v0.6.2')
  mkdirSync(join(cwd, 'docs'))
  const metadata = { applicationVersion: '0.6.2', revision: 1, sourceCommit }
  const writeMetadata = value => writeFileSync(join(cwd, 'docs/release.json'), JSON.stringify(value))
  writeMetadata(metadata)
  git('add', '.'); git('commit', '-m', 'documentation baseline')
  return { cwd, git, metadata, writeMetadata }
}

test('cria e reutiliza tag documental sem tocar na tag da aplicação ou mover referência existente', context => {
  const { cwd, git, metadata, writeMetadata } = fixture(context)
  const release = ensureDocumentationTag({ cwd })
  assert.equal(release.decision, 'create')
  assert.equal(release.tag, 'docs-v0.6.2')
  assert.equal(ensureDocumentationTag({ cwd }).decision, 'reuse')
  assert.ok(git('ls-remote', 'origin', 'refs/tags/v0.6.2').startsWith(metadata.sourceCommit))
  writeFileSync(join(cwd, 'docs/README.md'), '# Another revision\n')
  git('add', '.'); git('commit', '-m', 'new revision')
  assert.throws(() => ensureDocumentationTag({ cwd }), /outro commit/)
  assert.ok(git('ls-remote', 'origin', 'refs/tags/docs-v0.6.2').startsWith(release.commit))
  writeMetadata({ ...metadata, revision: 2 })
  git('add', '.'); git('commit', '-m', 'release revision two')
  const revised = ensureDocumentationTag({ cwd })
  assert.equal(revised.tag, 'docs-v0.6.2-r2')
  assert.equal(revised.decision, 'create')
  assert.equal(ensureDocumentationTag({ cwd }).decision, 'reuse')
  assert.ok(git('ls-remote', 'origin', 'refs/tags/docs-v0.6.2').startsWith(release.commit))
  assert.ok(git('ls-remote', 'origin', 'refs/tags/v0.6.2').startsWith(metadata.sourceCommit))
})

test('permite identificar defasagem mas impede tag nova com versão documentada incorreta', context => {
  const { cwd, metadata, writeMetadata } = fixture(context)
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ version: '0.7.0' }))
  assert.equal(readDocumentationRelease(cwd).current, false)
  assert.throws(() => ensureDocumentationTag({ cwd }), /outra versão/)
  writeMetadata({ ...metadata, applicationVersion: '0.7.0' })
  assert.throws(() => readDocumentationRelease(cwd), /código de referência/)
})

test('rejeita commit inexistente ou fora da ancestralidade documentada', context => {
  const { cwd, metadata, writeMetadata } = fixture(context)
  writeMetadata({ ...metadata, sourceCommit: 'f'.repeat(40) })
  assert.throws(() => readDocumentationRelease(cwd))
})
