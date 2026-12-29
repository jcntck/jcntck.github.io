import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HashRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { Hub } from '../shared/session/hub'
import { SESSION_LIFETIME, type AuthCandidate, type AuthPort, type Identity } from '../shared/session/auth-session'
import { CloudSession } from '../integrations/google-drive/session'
import type { HubModule } from './navigation'

function fixture(path = '/', modules?: readonly HubModule[], deferred = false) {
  const now = Date.now()
  const identity: Identity = { uid: 'fixture', googleId: 'google-fixture', name: 'Pessoa Teste', authTime: now, issuedAt: now }
  let observer: (candidate: AuthCandidate | null) => void = () => {}
  let verify: (identity: Identity) => void = () => {}
  const candidate: AuthCandidate = { uid: identity.uid, verify: () => deferred ? new Promise(resolve => { verify = resolve }) : Promise.resolve(identity) }
  const port: AuthPort = {
    configured: true, initialize: async () => true,
    observe(listener) { observer = listener; listener(deferred ? candidate : null); return () => {} },
    login: async () => observer(candidate), logout: async () => observer(null),
  }
  const load = vi.fn(async () => null)
  const save = vi.fn()
  const cloud = new CloudSession(() => ({ account: async () => ({ id: identity.googleId, name: identity.name }), load, save }))
  const hub = new Hub(port, cloud)
  window.location.hash = path
  render(<HashRouter><App hub={hub} modules={modules} /></HashRouter>)
  return { hub, load, save, identity, resolve: () => verify(identity) }
}

const heading = () => screen.queryByRole('heading', { name: 'Time Tracker' })
const login = async (hub: Hub) => {
  await waitFor(() => expect(hub.auth.getSnapshot().phase).toBe('anonymous'))
  await act(() => hub.auth.login())
}

describe('fundação Time Tracker', () => {
  it('oculta cards e conteúdo privado e retorna ao destino após login', async () => {
    const f = fixture('/time-tracker')
    expect(heading()).not.toBeInTheDocument()
    await waitFor(() => expect(window.location.hash).toBe('#/'))
    expect(screen.queryByRole('link', { name: /Time Tracker/ })).not.toBeInTheDocument()
    await login(f.hub)
    expect(await screen.findByRole('heading', { name: 'Time Tracker' })).toBeVisible()
    await waitFor(()=>expect(window.location.hash).toBe('#/time-tracker/calendar'))
    expect(screen.getByRole('region', {name:'Calendário de planejamento'})).toBeVisible()
    await act(() => f.hub.auth.logout())
    expect(heading()).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Time Tracker/ })).not.toBeInTheDocument()
  })

  it.each(['calendar','categories','activities','schedules','sync'])('protege e restaura subrota %s', async section => {
    const f=fixture(`/time-tracker/${section}`)
    await waitFor(()=>expect(window.location.hash).toBe('#/'))
    await login(f.hub)
    await waitFor(()=>expect(window.location.hash).toBe(`#/time-tracker/${section}`))
    expect(screen.getByRole('navigation',{name:'Seções do Time Tracker'})).toBeVisible()
  })

  it('mantém endereço direto durante restauração sem montar conteúdo privado', async () => {
    const f = fixture('/time-tracker', undefined, true)
    await waitFor(() => expect(f.hub.auth.getSnapshot().phase).toBe('restoring'))
    expect(heading()).not.toBeInTheDocument()
    expect(window.location.hash).toBe('#/time-tracker')
    await act(async () => { await Promise.resolve(); f.resolve() })
    expect(await screen.findByRole('heading', { name: 'Time Tracker' })).toBeVisible()
  })

  it('lista os dois cards reais sem oferecer Conexão como card', async () => {
    const f = fixture()
    await login(f.hub)
    const cards = within(screen.getByRole('region', { name: 'Seus módulos' }))
    expect(cards.getAllByRole('link')).toHaveLength(2)
    expect(cards.getByRole('link', { name: /Time Tracker/ })).toHaveAttribute('href', '#/time-tracker')
    expect(cards.getByRole('link', { name: /Mangás/ })).toHaveAttribute('href', '#/mangas')
    expect(cards.queryByRole('link', { name: /Conexão/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conexão' })).toBeVisible()
  })

  it('usa o registro sem fabricar destinos ausentes e admite metadados opcionais', async () => {
    const f = fixture('/', [{ id: 'custom', label: 'Ferramenta', path: '/custom', access: 'public', element: <h1>Ferramenta</h1>, home: { description: 'Descrição', action: 'Abrir' } }])
    await login(f.hub)
    const cards = within(screen.getByRole('region', { name: 'Seus módulos' }))
    expect(cards.getAllByRole('link')).toHaveLength(1)
    expect(cards.getByRole('link')).toHaveAttribute('href', '#/custom')
    expect(screen.queryByRole('link', { name: /Mangás|Time Tracker/ })).not.toBeInTheDocument()
    await userEvent.click(cards.getByRole('link'))
    expect(await screen.findByRole('heading', { name: 'Ferramenta' })).toBeVisible()
  })

  it('mostra estado vazio com registro sem cards', async () => {
    const f = fixture('/', [])
    await login(f.hub)
    expect(screen.getByText('O próximo espaço ainda está por vir.')).toBeVisible()
    expect(within(screen.getByRole('region', { name: 'Seus módulos' })).queryByRole('link')).not.toBeInTheDocument()
  })

  it.each([false, true])('abrir página não solicita consentimento nem opera Drive (conectado: %s)', async connected => {
    const f = fixture()
    await login(f.hub)
    const consent = vi.fn(async () => ({ access_token: 'synthetic', expires_in: 3600, scope: 'drive.file' }))
    if (connected) await act(() => f.hub.cloud.connect(consent))
    expect(f.hub.cloud.getSnapshot().pending).toBeUndefined()
    f.load.mockClear(); f.save.mockClear(); consent.mockClear()
    await userEvent.click(within(screen.getByRole('region', { name: 'Seus módulos' })).getByRole('link', { name: /Time Tracker/ }))
    expect(heading()).toBeVisible()
    expect(f.load).not.toHaveBeenCalled()
    expect(f.save).not.toHaveBeenCalled()
    expect(consent).not.toHaveBeenCalled()
  })

  it('recusa fase signed-in com identidade fora da validade e remove cards', async () => {
    const f = fixture()
    await login(f.hub)
    const now = vi.spyOn(Date, 'now').mockReturnValue(f.identity.authTime + SESSION_LIFETIME + 1)
    try {
      await userEvent.click(screen.getByRole('link', { name: 'Time Tracker' }))
      expect(heading()).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /Time Tracker/ })).not.toBeInTheDocument()
    } finally { now.mockRestore() }
  })
})
