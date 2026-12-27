import { readFileSync,readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect,it } from 'vitest'
it('domínio e aplicação não dependem de adapters ou APIs físicas',()=>{
  for(const layer of ['domain','application']) for(const file of readdirSync(resolve('src/modules/time-tracker',layer))) {
    if(!file.endsWith('.ts')||file.endsWith('.test.ts')) continue
    const source=readFileSync(resolve('src/modules/time-tracker',layer,file),'utf8')
    expect(source).not.toMatch(/from ['"][^'"]*(?:adapters|integrations|react|storage\/cache)/)
    expect(source).not.toMatch(/\b(?:fetch|indexedDB|localStorage|window|navigator|JSON|RequestInit|Response)\b/)
  }
})
