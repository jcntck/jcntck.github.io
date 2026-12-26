import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { classifyChanges, classifyPush } from './delivery.mjs'

test('documentação e ferramentas da entrega não republicam a aplicação', () => {
  assert.deepEqual(classifyChanges(['README.md', 'docs/architecture-overview.md', 'docs/release.json', '.github/workflows/prod.yml', 'scripts/docs-release.mjs', 'scripts/delivery.test.mjs', 'openspec/specs/cloud-library/spec.md']), { application: false, documentation: true })
})

test('alteração da aplicação continua publicando; release documental exige metadados alterados', () => {
  for (const path of ['src/main.tsx', 'public/favicon.ico', 'package.json', 'package-lock.json', 'vite.config.ts', 'scripts/release.mjs', 'unknown-file']) {
    assert.deepEqual(classifyChanges(['docs/README.md', path]), { application: true, documentation: false })
  }
  assert.deepEqual(classifyChanges(['src/main.tsx', 'docs/release.json']), { application: true, documentation: true })
})

test('evidências e mudanças de pipeline isoladas não geram tags nem deploy', () => {
  assert.deepEqual(classifyChanges(['docs/releases/0.6.2.md', '.github/workflows/dev.yml', '.release.json']), { application: false, documentation: false })
})

test('SHAs inválidos falham; primeiro push conserva validação da aplicação', () => {
  assert.throws(() => classifyPush({ before: 'main', after: 'a'.repeat(40) }), /inválidos/)
  assert.deepEqual(classifyPush({ before: '0'.repeat(40), after: 'a'.repeat(40) }), { application: true, documentation: false })
})

test('considera o push inteiro e detecta código renomeado para docs como mudança da aplicação', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'my-hub-delivery-'))
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  try {
    git('init'); git('config', 'user.name', 'Delivery test'); git('config', 'user.email', 'delivery@example.invalid')
    mkdirSync(join(cwd, 'src')); mkdirSync(join(cwd, 'docs'))
    writeFileSync(join(cwd, 'src/example.ts'), 'export const example = 1\n')
    git('add', '.'); git('commit', '-m', 'initial')
    const before = git('rev-parse', 'HEAD')
    writeFileSync(join(cwd, 'src/example.ts'), 'export const example = 2\n')
    git('commit', '-am', 'application change')
    writeFileSync(join(cwd, 'docs/README.md'), '# Docs\n')
    git('add', '.'); git('commit', '-m', 'docs change')
    assert.equal(classifyPush({ cwd, before, after: git('rev-parse', 'HEAD') }).application, true)
    const renameBase = git('rev-parse', 'HEAD')
    renameSync(join(cwd, 'src/example.ts'), join(cwd, 'docs/example.ts'))
    git('add', '-A'); git('commit', '-m', 'move code to docs')
    assert.equal(classifyPush({ cwd, before: renameBase, after: git('rev-parse', 'HEAD') }).application, true)
  } finally { rmSync(cwd, { recursive: true, force: true }) }
})
