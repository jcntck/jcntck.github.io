import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { CloudSession } from '../../integrations/google-drive/session'
import { Hub } from '../../shared/session/hub'
import { HubContext } from '../../shared/session/hooks'
import { LibraryError, applyOperation, emptyEnvelope, type Snapshot } from '../../shared/storage/library'
import { MangasPage } from './MangasPage'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
})

async function setup(remote: Snapshot | null = null, connected = true) {
  const save = vi.fn(async (base: Snapshot | null, op: Parameters<typeof applyOperation>[1]): Promise<Snapshot> => {
    remote = { fileId: 'test-file', document: applyOperation(base?.document ?? emptyEnvelope(), op) }
    return structuredClone(remote)
  })
  const cloud = new CloudSession(() => ({ account: async () => ({ id: 'A', name: 'Conta de teste' }), load: async () => structuredClone(remote), save }))
  const hub = new Hub({ configured: false, initialize: async () => false, observe: () => () => {}, login: async () => {}, logout: async () => {} }, cloud)
  vi.spyOn(hub.auth, 'isValid').mockReturnValue(true)
  if (connected) await cloud.connect(async () => ({ access_token: 'test-memory', expires_in: 3600, scope: '' }))
  render(<MemoryRouter><HubContext.Provider value={hub}><MangasPage /></HubContext.Provider></MemoryRouter>)
  return { cloud, save, user: userEvent.setup(), remote: () => remote }
}
it('aguarda leitura válida e não apresenta biblioteca desconhecida como vazia', async () => {
  const { save } = await setup(null, false)
  expect(screen.getByRole('button', { name: 'Cadastrar mangá' })).toBeDisabled()
  expect(screen.queryByRole('link', { name: /Abrir Conexão/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Conectar Google Drive' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sincronizar' })).toBeDisabled()
  expect(screen.queryByText(/Ainda não há mangás cadastrados/)).not.toBeInTheDocument()
  expect(save).not.toHaveBeenCalled()
})
it('valida, prepara sem escrever, preserva formulário na falha e confirma retry com UUID estável', async () => {
  const { cloud, save, user, remote } = await setup({ fileId: 'test-file', document: { ...emptyEnvelope(), diagnostics: { probe: 'keep' }, modules: { other: 'keep' } } })
  await user.click(screen.getByRole('button', { name: 'Cadastrar mangá' }))
  await user.click(screen.getByRole('button', { name: 'Salvar leitura' }))
  expect(screen.getByText('Informe o título.')).toBeVisible()
  expect(screen.getByLabelText('Título')).toHaveAttribute('aria-invalid', 'true')
  expect(cloud.getSnapshot().pending).toBeUndefined()
  await user.type(screen.getByLabelText('Título'), 'One Piece')
  await user.type(screen.getByLabelText('Nome em inglês (opcional)'), '  Pirate Adventure  ')
  await user.type(screen.getByLabelText('Último capítulo lido'), 'Extra 1')
  await user.clear(screen.getByLabelText('Data da leitura'))
  await user.type(screen.getByLabelText('Data da leitura'), '2026-04-06')
  await user.type(screen.getByLabelText('Link da scan (opcional)'), 'javascript:alert(1)')
  await user.click(screen.getByRole('button', { name: 'Salvar leitura' }))
  expect(screen.getByLabelText('Link da scan (opcional)')).toHaveAttribute('aria-invalid', 'true')
  expect(cloud.getSnapshot().pending).toBeUndefined()
  await user.clear(screen.getByLabelText('Link da scan (opcional)'))
  await user.type(screen.getByLabelText('Link da scan (opcional)'), 'https://scan.example/obra')
  expect(screen.queryByLabelText('Nome da scan (opcional)')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Salvar leitura' }))
  expect(screen.queryByRole('form')).not.toBeInTheDocument()
  expect(screen.getByText(/leitura salva nesta aba/)).toBeVisible()
  expect(screen.getByRole('img', { name: 'Pendente de sincronização: One Piece' })).toBeInTheDocument()
  expect(screen.queryByText('Pirate Adventure')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Editar One Piece' })).toHaveAccessibleName('Editar One Piece')
  expect(save).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Editar One Piece' }))
  const operation = cloud.getSnapshot().pending!
  save.mockRejectedValueOnce(new LibraryError('network', 'Falha de rede simulada.'))
  await user.click(screen.getByRole('button', { name: 'Sincronizar' }))
  expect(await screen.findByText('Falha de rede simulada.')).toBeVisible()
  expect(screen.getByLabelText('Título')).toHaveValue('One Piece')
  expect(screen.getByLabelText('Data da leitura')).toHaveValue('2026-04-06')
  expect(screen.queryByText('Confirmado no Drive')).not.toBeInTheDocument()
  await act(() => cloud.connect(async () => ({ access_token: 'retry', expires_in: 3600, scope: '' })))
  await user.click(screen.getByRole('button', { name: 'Sincronizar' }))
  expect(await screen.findByRole('img', { name: 'Confirmado no Drive: One Piece' })).toBeInTheDocument()
  expect(save.mock.calls[1][1].id).toBe(operation.id)
  expect(remote()?.document.diagnostics).toEqual({ probe: 'keep' })
  expect(remote()?.document.modules.other).toBe('keep')
  expect((remote()!.document.modules.mangas as { items: { scanName: string }[] }).items[0].scanName).toBeUndefined()
  expect((remote()!.document.modules.mangas as { items: { englishTitle: string }[] }).items[0].englishTitle).toBe('Pirate Adventure')
  const id = (remote()!.document.modules.mangas as { items: { id: string }[] }).items[0].id
  await user.click(screen.getByRole('button', { name: 'Editar One Piece' }))
  expect(screen.getByLabelText('Link da scan (opcional)')).toHaveValue('https://scan.example/obra')
  expect(screen.queryByLabelText('Nome da scan (opcional)')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Nome em inglês (opcional)')).toHaveValue('Pirate Adventure')
  await user.clear(screen.getByLabelText('Nome em inglês (opcional)'))
  await user.clear(screen.getByLabelText('Link da scan (opcional)'))
  await user.clear(screen.getByLabelText('Título')); await user.type(screen.getByLabelText('Título'), 'One Piece corrigido')
  await user.click(screen.getByRole('button', { name: 'Salvar leitura' }))
  await user.click(screen.getByRole('button', { name: 'Sincronizar' }))
  expect(screen.queryByText('06/04/2026')).not.toBeInTheDocument()
  expect((remote()!.document.modules.mangas as { items: { id: string }[] }).items[0].id).toBe(id)
  expect((remote()!.document.modules.mangas as { items: { scanUrl?: string }[] }).items[0]).not.toHaveProperty('scanUrl')
  expect((remote()!.document.modules.mangas as { items: { scanName?: string }[] }).items[0]).not.toHaveProperty('scanName')
  expect(screen.queryByRole('form')).not.toBeInTheDocument()
  expect((remote()!.document.modules.mangas as { items: { englishTitle?: string }[] }).items[0]).not.toHaveProperty('englishTitle')
  await act(() => cloud.disconnect())
})
it('bloqueia seção corrompida sem substituí-la por dados vazios', async () => {
  const { save, cloud } = await setup({ fileId: 'file', document: { ...emptyEnvelope(), modules: { mangas: { items: [{}] } } } })
  expect(await screen.findByRole('alert')).toHaveTextContent('registro de mangá inválido')
  expect(screen.getByRole('button', { name: 'Cadastrar mangá' })).toBeDisabled()
  expect(save).not.toHaveBeenCalled()
  await act(() => cloud.disconnect())
})

it('observa expiração e reconexão sem controles OAuth no módulo', async () => {
  vi.useFakeTimers()
  const { cloud } = await setup()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  await act(() => vi.advanceTimersByTimeAsync(3_600_001))
  expect(screen.queryByRole('link', { name: /Abrir Conexão/ })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Cadastrar mangá' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Sincronizar' })).toBeDisabled()
  await act(() => cloud.connect(async () => ({ access_token: 'retry', expires_in: 3600, scope: '' })))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Cadastrar mangá' })).toBeEnabled()
  await act(() => cloud.disconnect())
  vi.useRealTimers()
})

it('divide progresso em abas acessíveis, combina tipo e revela a obra ao concluir', async () => {
  const item = { id: 'a30bb95b-a749-4366-8e68-ec1e3f7bc5f3', title: 'Leitura de teste', lastChapter: '12.5', lastReadOn: '2026-01-01', updatedAt: '2026-01-01T00:00:00Z' }
  const { user, save, cloud } = await setup({ fileId: 'test-file', document: { ...emptyEnvelope(), modules: { mangas: { items: [item] } } } })
  expect(screen.getByRole('tab', { name: 'Em andamento (1)' })).toHaveAttribute('aria-selected', 'true')
  await user.selectOptions(screen.getByLabelText('Filtrar tipo'), 'comics')
  await user.click(screen.getByRole('button', { name: 'Editar Leitura de teste' }))
  await user.selectOptions(screen.getByLabelText('Progresso da leitura'), 'completed')
  await user.selectOptions(screen.getByLabelText('Tipo de obra'), 'novel')
  await user.click(screen.getByRole('button', { name: 'Salvar leitura' }))
  expect(screen.getByRole('tab', { name: 'Concluídas (1)' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByLabelText('Filtrar tipo')).toHaveValue('all')
  expect(screen.getByText('Novel', { selector: 'span' })).toBeVisible()
  expect(screen.getByLabelText('Último capítulo lido: 12.5')).toBeVisible()
  expect(cloud.pendingSection('modules', 'mangas')).toMatchObject({ items: [{ ...item, readingStatus: 'completed', workType: 'novel', updatedAt: expect.any(String) }] })
  expect(save).not.toHaveBeenCalled()
  await user.click(screen.getByRole('tab', { name: 'Em andamento (0)' }))
  expect(screen.queryByRole('heading', { name: item.title })).not.toBeInTheDocument()
  await user.keyboard('{End}')
  expect(screen.getByRole('tab', { name: 'Concluídas (1)' })).toHaveFocus()
  await act(() => cloud.disconnect())
})
