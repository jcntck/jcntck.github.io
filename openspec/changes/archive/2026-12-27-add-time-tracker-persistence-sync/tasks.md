## 1. Preparação e seleção da entrega

- [x] 1.1 Confirmar branch `dev`, preservar alterações alheias (incluindo `docs/frontend/`), versão alvo aprovada `1.1.0` e homologação da fundação; verificar com `git status`, issue #15, proposal e `docs/releases/1.0.0.md`.
- [x] 1.2 Alinhar `package.json` e versões raiz/`packages['']` do lockfile com a change e selecionar exclusivamente `add-time-tracker-persistence-sync` em `.release.json`; verificar `npm run check:release`.
- [x] 1.3 Adicionar `fake-indexeddb` somente como devDependency para testes locais de contrato; verificar instalação pelo lockfile em Node 22 e ausência de nova dependência de produção.

## 2. Contratos, registros e invariantes

- [x] 2.1 Criar as fronteiras `domain`, `application` e `adapters` e os ports Repository, RemoteStore, DriveAccess e Runtime definidos no design; verificar tipos e teste de importações que impeça dependências físicas em domínio/aplicação.
- [x] 2.2 Implementar identidades/revisões, change sets com pré-condições, tombstones e registros estruturais mínimos de categoria, atividade e apontamento; verificar validação de formatos, vínculos, nomes, histórico de concluídas e execução aberta com fixtures, sem casos de uso/telas de negócio.
- [x] 2.3 Implementar validação integral de referências e intervalos `[início,fim)`, adjacência, unicidade de aberto e sobreposição real; verificar matriz de candidatos válidos/inválidos e que sobreposição de planejamento de fixture não é colisão real.
- [x] 2.4 Definir codecs de envelope/payload com versões, preservação de extensões e bloqueio de tipos desconhecidos; verificar round trip, corrupção, mesma revisão com payload diferente e codec de fixture de configuração histórica sem registrá-lo na produção.
- [x] 2.5 Documentar contrato próprio em `docs/time-tracker-storage-contract.md`, indexado em `docs/README.md`, distinguindo contratos entregues de formatos de planejamento/favoritos das próximas features; verificar links e correspondência aos tipos/testes.

## 3. Persistência local durável

- [x] 3.1 Implementar Repository IndexedDB com stores e chaves por Google subject, inicialização sem presumir ausência remota e abertura somente sob identidade válida; verificar suíte de contrato compartilhada com adapter em memória e casos de isolamento A/B.
- [x] 3.2 Implementar commit transacional de projeção/revisão/outbox e transações de preparação, confirmação e conflito; verificar abort, falha entre gravações, revisão local obsoleta e que a Promise resolve somente após complete.
- [x] 3.3 Persistir lote imutável, reserva de criação, retry/nextAttemptAt e snapshots de recuperação; verificar crash/reload em cada fronteira, preservação de IDs e falha de commit da confirmação sem perda da fila.
- [x] 3.4 Tratar quota, banco inválido, blocked, versionchange e versão física futura sem reset/fallback silencioso; verificar erro observável e permanência do estado anterior em testes de falha e IndexedDB real no Playwright.
- [x] 3.5 Coordenar abas por transações/revisão local, Web Locks para envio e BroadcastChannel para invalidação; verificar dois pages da mesma origem, atualização da visão, lock único e bloqueio de envio sem Web Locks, mantendo commit local.
- [x] 3.6 Documentar durabilidade, limites do navegador, particionamento e recuperação no contrato; verificar exemplos contra a suíte e ausência de tokens/credenciais em todos os stores.

## 4. Autorização Drive compartilhada com compatibilidade legada

- [x] 4.1 Extrair DriveAuthorization e compô-la em Hub, preservando scopes, UserInfo.sub, token em memória, gerações e expiração; verificar login independente, conta incorreta e autorização recusada/cancelada sem leitura de arquivos.
- [x] 4.2 Adaptar CloudSession à autorização delegada mantendo fachada, factories de teste, estado e semântica manual de Conexão/Mangás; executar os testes existentes de session, cache-session, merge-session, DriveStorage e useDriveActions.
- [x] 4.3 Propagar logout/troca/expiração/desconexão aos dois consumidores e capturar credencial/geração por requisição; verificar respostas tardias e troca A→B durante autorização, leitura e envio sem usar token de B em operações de A.
- [x] 4.4 Separar erro de documento legado da disponibilidade de autorização do Time Tracker; verificar JSON de Mangás inválido sem impedir acesso autorizado ao documento próprio, sem enviar sua fila manual.
- [x] 4.5 Registrar em novo ADR de `docs/adr/` a arquitetura do Time Tracker e a extração restrita da autorização, com links no índice; conferir que ADRs históricos não passam a descrever a nova arquitetura como comportamento da versão 0.6.2.

## 5. Documento remoto e criação idempotente

- [x] 5.1 Implementar adapter Drive próprio para marcador `time-tracker-v1`, MIME, documentType/documentId e descoberta paginada conservadora; verificar zero/um/vários candidatos, incompleteSearch e que `my-hub.json` não é lido como Time Tracker nem alterado.
- [x] 5.2 Implementar leitura/validação e metadados fileId/link separados do envelope; verificar JSON inválido, formatos desconhecidos, extensões e 403/404/mudança de identidade de documento conhecido sem recriação automática.
- [x] 5.3 Implementar ativação explícita do documento vazio com intenção durável, files.generateIds e reserva persistida antes do POST; verificar resposta perdida, refresh, 409 e descoberta antes do retry sem segundo arquivo ou dados de negócio fictícios.
- [x] 5.4 Implementar envio de candidato validado até 4 MiB, cópias duráveis antes de escrever e releitura posterior; verificar sucesso, resposta perdida, falha ao guardar recovery, limite de bytes e releitura divergente sem confirmação falsa.
- [x] 5.5 Documentar descoberta, inicialização, erros, tamanho e limites de concorrência no contrato/ADR; conferir contra os endpoints reais documentados, sem pressupor compare-and-swap ou retenção garantida de revisões Drive.

## 6. Reconciliação e confirmação recuperável

- [x] 6.1 Implementar mescla pura em três vias por identidade e revisão, preservando alterações independentes e extensões; verificar toda a matriz do design, ausência de registro sem tombstone, relógios divergentes, base desconhecida e idempotência, sem Last Write Wins ou união automática por nome.
- [x] 6.2 Implementar tombstones persistentes e tratamento explícito de edição/exclusão; verificar cópia antiga sem ressurreição, exclusão concorrente em conflito e que marcadores não são compactados automaticamente.
- [x] 6.3 Validar candidato completo depois da mescla e registrar conflito de conjunto antes de alterar visão confirmada; verificar duas execuções abertas, sobreposição real e exclusões com referências, preservando versões/fila e impedindo PATCH.
- [x] 6.4 Implementar recibos e transições de revisão para reconhecer operações já aplicadas, inclusive superadas por publicação posterior; verificar resposta perdida de POST/PATCH, recibo inconsistente, evolução até tombstone e zero duplicação de efeitos.
- [x] 6.5 Implementar captura de lote finito, rebase de edições posteriores e confirmação local transacional; verificar edição durante envio, revisão local alterada, crash e falha de confirmação local sem descartar nova pendência.
- [x] 6.6 Documentar a matriz de mescla, evidências de confirmação e política de exclusão no contrato; conferir exemplos com os casos automatizados, incluindo bloqueio de histórico incompatível e ausência de promessa de colaboração simultânea.

## 7. Automação e recuperação manual

- [x] 7.1 Compor controlador observável de Time Tracker em Hub e runtime de ativação/rede/foco/visibilidade com revalidação Auth; verificar debounce 750 ms, coalescência de eventos, ciclo único, pausa em aba/módulo inativo e zero consentimento/polling automático.
- [x] 7.2 Implementar retomada de pendências somente com autorização válida da conta, consulta antes de retry e ausência de escrita sem mudança; verificar refresh, retorno ao módulo/rede, expiração e que conectar/reler Mangás não envia sua fila.
- [x] 7.3 Implementar classificação de falhas, Retry-After e backoff com jitter/limite persistido; verificar 401, 403 de quota versus permissão, 429, 5xx e rede com relógio/agendador controlados, sem reset do limite no refresh.
- [x] 7.4 Implementar resolução durável por identidade/grupo dependente, pré-visualização, cancelamento e nova conferência remota; verificar escolha inválida, alteração remota posterior, preservação de mudanças independentes e nova operação para decisão válida.
- [x] 7.5 Exigir confirmação explícita de descartes/exclusões na resolução e dupla confirmação quando houver apontamento, mantendo recovery; verificar que cancelar não altera dados e referências impedem exclusão indevida de categoria/atividade.
- [x] 7.6 Documentar gatilhos, estados, falhas e resolução no contrato e roteiro da entrega; conferir que não se promete login offline, execução com aplicativo fechado ou exclusividade entre dispositivos.

## 8. Página real de armazenamento e provas em navegador

- [x] 8.1 Acrescentar estado acessível e ações aplicáveis à TimeTrackerPage: ativar vazio após ausência confirmada, conferir/repetir, link Conexão/documento e conflitos; verificar testes de apresentação, temas, foco e responsividade sem cadastros/calendário/temporizador fictícios.
- [x] 8.2 Atualizar os cenários Vitest/Playwright da fundação: desconectado continua sem operações Drive; conectado passa a conferir documento próprio; verificar login/restauração/logout e preservar todas as proteções de rota.
- [x] 8.3 Criar fixture exclusiva de testes para operações de contrato e remoto simulado comum entre contextos; verificar no Playwright IndexedDB real, edição offline, refresh, alternância sequencial e execução aberta, sem habilitar seed ou APIs de teste na entrada de produção.
- [x] 8.4 Exercitar conflitos, exclusões, resolução cancelada/confirmada e troca de identidade em desktop/mobile; verificar cópias duráveis, nenhuma publicação inválida, mesmo documento e estado observável correto.
- [ ] 8.5 Verificar o roteiro real sem fixtures usando inicialização vazia e leitura por segundo dispositivo; escrever instruções em `docs/releases/1.1.0.md`, distinguindo esta homologação da prova de check-in/out reservada à #18.

## 9. Integração, consumo e entrega

- [x] 9.1 Instrumentar contagem por endpoint/status, bytes e duração sem payload/identidade/token; verificar debounce, ciclos sem alteração e retries e registrar medição/estimativa por método no relatório da entrega.
- [x] 9.2 Executar em Node 22 `npm ci`, lint, typecheck, testes, check:release, build, test:browser e `openspec validate add-time-tracker-persistence-sync --strict`; verificar regressão completa, fronteiras, artefato sem fixtures e coerência pacote/lockfile/change/identificação pública.
- [x] 9.3 Após implementação e checks locais, abrir imediatamente PR `dev` → `main` referente à #15, com instruções `npm ci`, `npm run dev -- --host 127.0.0.1`, roteiro e resultados AC-01 a AC-12; verificar URL/origem/base e registrar a entrega para teste antes de aguardar avaliação.
- [x] 9.4 Acompanhar revisão do titular e corrigir no mesmo PR: cada fix solicitado incrementa patch em pacote/lockfile/alvo e atualiza evidências; verificar versões coerentes e repetir os checks afetados antes de novos commits.
- [x] 9.5 Aguardar merge exclusivo do titular e acompanhar validação/publicação do commit final pelo workflow existente; verificar criação da tag `v<versão-final>` no mesmo fluxo, sem antecipar/mover tags ou gravar commits em main.
- [ ] 9.6 Conferir versão publicada, pacote/lockfile/alvo, rodapé/version.json, tag, SHA, execução e URL; registrar evidências e consumo observado sem dados privados em `docs/releases/`, verificando com o titular plano gratuito/cotas efetivas sem habilitar cobrança.
- [ ] 9.7 Obter homologação explícita após inicialização/leitura reais em computador/celular e regressão de Mangás/Conexão; registrar aceite e limitações das provas com fixtures antes de iniciar #13.

## Workflow follow-up

- Sincronizar specs e arquivar a change somente no fechamento solicitado após entrega e homologação.
- Atualizar referências da entrega caso o patch homologado substitua 1.1.0, sem atribuir retrospectivamente os novos contratos à documentação histórica.

## Registro de arquivamento

Arquivada em 2026-12-27 por autorização explícita do titular (“sync e arquivar”), com specs sincronizadas e 45/48 tarefas marcadas. As tarefas 8.5, 9.6 e 9.7 permanecem abertas no histórico por ausência de evidência detalhada das verificações reais entre dispositivos, cotas/consumo e homologação completa. O aceite geral, merge, publicação, tag e SHA foram registrados no relatório 1.1.0; não se declarou execução de login real pelo agente.
