import { expect, type BrowserContext, type Page } from '@playwright/test'
import type { LocalState } from '../../../src/modules/time-tracker/application/ports'
import type { RecordVersion, Value } from '../../../src/modules/time-tracker/domain/model'
import type { Rule, Schedule } from '../../../src/modules/time-tracker/domain/scheduling'
export const fixture = 'http://127.0.0.1:5175/tests/browser/fixtures/time-tracker.html'
export const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export async function backend(context: BrowserContext, store: { document: unknown; writes: number } = { document: null, writes: 0 }) {
  await context.route('https://accounts.google.com/gsi/client', route => route.fulfill({ contentType: 'application/javascript', body: `window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:()=>c.callback({access_token:'synthetic',expires_in:3600,scope:'https://www.googleapis.com/auth/drive.file openid'})}),hasGrantedAllScopes:()=>true}}}` }))
  await context.route('https://openidconnect.googleapis.com/v1/userinfo', route => route.fulfill({ json: { sub: 'test-google-A' } }))
  await context.route('https://www.googleapis.com/**', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.pathname.endsWith('/about')) return route.fulfill({ json: { user: { permissionId: 'test-google-A', displayName: 'Teste' } } })
    if (url.pathname.endsWith('/generateIds')) return route.fulfill({ json: { ids: ['tracker-file'] } })
    if (request.method() === 'POST' || request.method() === 'PATCH') {
      const body = request.postData()!; store.writes++
      store.document = JSON.parse(request.method() === 'POST' ? body.split('\r\n\r\n').at(-1)!.split('\r\n--')[0] : body)
      return route.fulfill({ json: { id: 'tracker-file' } })
    }
    if (url.searchParams.get('alt') === 'media') return route.fulfill({ json: store.document })
    return route.fulfill({ json: { files: store.document && url.searchParams.get('q')?.includes('time-tracker-v1') ? [{ id: 'tracker-file' }] : [] } })
  })
  return store
}
export async function local(page: Page): Promise<LocalState> {
  const serialized = await page.evaluate(async () => JSON.stringify(await (window as unknown as { trackerTest: { local(): Promise<LocalState> } }).trackerTest.local()))
  return JSON.parse(serialized) as LocalState
}
export async function save(page: Page, records: RecordVersion[]) {
  await page.evaluate(async serialized => { await (window as unknown as { trackerTest: { save(records: RecordVersion[]): Promise<void> } }).trackerTest.save(JSON.parse(serialized)) }, JSON.stringify(records))
}
export async function navigate(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Alternar navegação' })
  if (await menu.getAttribute('aria-expanded') !== 'true') await menu.click()
  await page.getByRole('link', { name, exact: true }).click()
}
export async function connect(page: Page) {
  await navigate(page, 'Conexão'); await page.getByRole('button', { name: 'Conectar Google Drive' }).click()
  await expect(page.getByText('Conta conectada e documento conferido.', { exact: true })).toBeVisible()
  await navigate(page, 'Time Tracker')
}
export function records(): RecordVersion[] {
  const row = (kind: RecordVersion['kind'], n: number, payload: Record<string, Value>): RecordVersion => ({ kind, id: id(n), revision: id(n + 100), payloadVersion: 1, payload })
  const category = row('category', 1, { name: 'Pessoal' })
  const block = row('activity', 2, { name: 'Estudar', categoryId: id(1), status: 'Active', criterion: 'Duration', modality: 'Time Block', flexibility: 'Flexible' })
  const task = row('activity', 3, { name: 'Ler', categoryId: id(1), status: 'Active', criterion: 'Frequency', modality: 'Daily Task' })
  const schedule = (n: number, activity: RecordVersion, rule: Rule) => row('schedule', n, { activityId: activity.id, createdAt: '2026-12-01T00:00:00.000Z', snapshots: [{ id: id(n + 200), recordedAt: '2026-12-01T00:00:00.000Z', segments: [{ id: id(n + 300), from: '2026-12-01T00:00:00.000Z', rule }], exceptions: [], reservedDates: [] }] } as unknown as Record<string, Value>)
  return [category, block, task,
    schedule(10, block, { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC', startTime: '09:00', endTime: '10:00' }),
    schedule(11, block, { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC', startTime: '09:30', endTime: '10:30' }),
    schedule(12, block, { pattern: 'daily', startDate: '2027-01-01', zone: 'UTC', startTime: '23:00', endTime: '01:00' }),
    schedule(13, task, { pattern: 'daily', startDate: '2027-01-01', zone: 'Pacific/Kiritimati' }),
  ]
}
export async function setup(page: Page, context: BrowserContext, clock = new Date('2027-01-04T12:00:00.000Z')) {
  const store = await backend(context)
  await page.clock.install({ time: clock })
  await page.goto(`${fixture}#/time-tracker/calendar`)
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await connect(page)
  await page.getByRole('link', { name: 'Sincronização', exact: true }).click(); await page.getByRole('button', { name: 'Ativar armazenamento do Time Tracker' }).click()
  await expect(page.getByRole('status')).toHaveText('Confirmado no Drive.')
  await save(page, records())
  await expect.poll(async () => (await local(page)).outbox.length).toBe(0)
  await page.getByRole('link', { name: 'Calendário', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Calendário', exact: true })).toBeVisible()
  return store
}
export const latest = (row: RecordVersion) => (row.payload as unknown as Schedule).snapshots.at(-1)!
