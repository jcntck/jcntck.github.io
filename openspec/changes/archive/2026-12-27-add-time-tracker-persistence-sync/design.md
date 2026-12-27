## Context

Motivação e limites em [proposal.md](proposal.md). A aplicação está em 1.0.0, e [a entrega anterior](../../../../docs/releases/1.0.0.md) registra publicação e aceite do titular. A direção de #15 já aprova arquitetura hexagonal, Repository, IndexedDB e documento Drive separado; este design detalha essas escolhas.

Constatações da implementação:

- `src/modules/time-tracker/TimeTrackerPage.tsx` é uma página sem estado ou efeitos. A spec da fundação proíbe operações Drive ao abri-la; o delta `time-tracker` altera explicitamente esse comportamento quando já existe autorização válida.
- `Hub` compõe `AuthSession` e `CloudSession`. Esta última reúne token, conferência de conta, documento legado, cache, fila e mescla de Mangás. Não há port reutilizável de autorização separado do documento.
- `DriveStorage` conhece `mergeMangas`; seções legadas diferentes de Mangás podem usar Last Write Wins. Não é um adapter adequado para a política do Time Tracker. `BrowserLibraryCache` usa localStorage por Google subject e precisa continuar atendendo Mangás.
- `useDriveActions` e `DrivePanel` gerenciam conexão explícita; `HubProvider` revalida login e retoma automação legada em foco/visibilidade. Os testes já injetam Auth/CloudSession e usam uma entrada Vite exclusiva de testes, ausente do bundle publicado.
- `.release.json` seleciona somente a fundação arquivada. Node 22 e os checks existentes serão reutilizados. Documentação geral tem referência histórica 0.6.2; não atribuir a ela um contrato implementado de 1.1.0 durante o planejamento.

As fontes de produto são os quatro arquivos em [docs/product/time-tracker](../../../../docs/product/time-tracker/README.md). Em particular: persistir fatos/configurações/exceções; não materializar recorrências; BR-025 preserva história de planejamento, BR-072 distingue fuso civil de UTC, BR-081 mantém execução aberta e BR-082 impede restauração indevida de exclusão. As futuras ações compostas de BR-087 exigem transação local, sem prometer transação entre dispositivos.

## Goals / Non-Goals

**Goals:** estabelecer fronteiras verificáveis de dependência, um commit local durável com outbox, um documento independente e uma máquina de sincronização recuperável. Definir critérios concretos para confirmações, conflitos e falhas; comprovar os AC-01 a AC-12 sem controles fictícios de negócio.

**Non-Goals:** refatorar todo o hub, compartilhar filas de documentos diferentes, generalizar adapters para tecnologias hipotéticas ou implementar as jornadas UF-01 a UF-08. Os contratos recebem fixtures de fatos de domínio, mas não oferecem cadastro, recorrência, check-in/out ou análises ao usuário nesta entrega.

## Decisions

### 1. Fronteiras hexagonais restritas ao módulo

Estrutura proposta:

```text
src/modules/time-tracker/
  domain/         identidades, registros, invariantes e reconciliação pura
  application/    ports, commits locais, sincronização, resolução, estado observável
  adapters/       IndexedDB, codecs JSON, documento Drive, relógio/eventos do navegador
  TimeTrackerPage.tsx e componentes de estado/recuperação
```

`domain` não importa React, integrações ou APIs de navegador. `application` depende de tipos/ports e domínio; não usa fetch, IndexedDB, localStorage, serialização JSON ou globais de navegador. Relógio, gerador de IDs, agendador e eventos são injetados na composição. Testes de fronteira verificam importações, além dos testes de contrato. Os adapters dependem dos ports, nunca o contrário. Não criar CRUD genérico compartilhado com Mangás.

Ports necessários, com DTOs tipados e erros discriminados:

| Port | Operações e garantias |
| --- | --- |
| `TimeTrackerRepository` | Abrir estado de uma conta; ler visão confirmada/projetada; `commit(expectedLocalRevision, changeSet)`; ler fila/base/conflitos; preparar lote; confirmar ou registrar conflito de forma transacional. Todas as mutações conferem a revisão local esperada. |
| `TimeTrackerRemoteStore` | Descobrir documento; ler snapshot; reservar identidade de criação; enviar candidato com tentativa estável. Retorna documento/metadados e erros tipados; não altera fila nem decide mescla. |
| `DriveAccessPort` | Observar disponibilidade de autorização da identidade esperada e executar requisições sob uma geração vinculada àquela identidade; invalidar/cancelar. Não expõe token a domínio/UI e não solicita consentimento por conta própria. |
| `SyncRuntime` | IDs, relógio, agendamento/cancelamento e sinais de ativação/rede/visibilidade; implementações de navegador ficam fora da aplicação. |

O change set é uma lista de alterações de registros com pré-condições de revisão; o chamador não recebe uma transação IndexedDB nem executa fetch dentro dela. A aplicação calcula o próximo estado, valida, e o Repository confirma revisão/estado/fila em uma transação curta. Conflito de revisão local exige releitura e recálculo. O retorno de `commit` só resolve após `transaction.complete`.

### 2. Uma autorização compartilhada, dois documentos independentes

Extrair de `CloudSession` um serviço `DriveAuthorization` em `src/integrations/google-drive/`, composto por `Hub`. Ele concentra token volátil, expiração, UserInfo.sub, identidade esperada, geração e cancelamento. Reutiliza `identity.ts`, configuração existente e scopes `drive.file` + `openid`. A comparação com `AuthSession.identity.googleId` precede qualquer leitura de arquivo. Token nunca entra em DTOs persistidos, logs ou links.

Manter a fachada pública de `CloudSession` (`connect`, `disconnect`, `reload`, `sync`, assinaturas e estado) para consumidores e testes legados. Seu adapter passa a usar acesso delegado, sem mudar `my-hub.json`, localStorage, mescla ou política manual. Preservar a possibilidade de construir CloudSession isolada com adapters de teste. `hub.drive` controla a autorização compartilhada; `hub.cloud` continua a sessão do documento legado; `hub.timeTracker` compõe o novo controlador. A sessão legada não é a fonte de disponibilidade do novo armazenamento: erro no JSON de Mangás não invalida uma autorização conferida.

`useDriveActions` mantém a semântica atual de Conexão/Mangás. Conectar em Conexão autoriza e lê o documento legado, sem enviar filas. O Time Tracker oferece link para Conexão quando precisa autorizar; ao voltar, ativa sua leitura/sincronização independentemente do sucesso de leitura do JSON legado. Desconectar Drive pela fachada invalida o serviço comum e pausa ambos os consumidores. Login/troca/expiração invalidam a geração, abortam requisições possíveis, desmontam estado privado e cancelam agendamentos de ambos.

Cada requisição captura proprietário e geração; a autorização é conferida antes de iniciar e o resultado antes de aplicar. Uma requisição já aceita pelo Drive pode concluir depois do logout: não é possível desfazer essa escrita. Ela usou exclusivamente a credencial antiga; seu resultado não aparece na conta nova. A tentativa durável antiga permite conferir o efeito ao voltar à conta correta. Não usar getter que possa entregar token de B para uma operação iniciada por A.

Alternativas descartadas: criar outro consentimento/token por módulo, expor o token privado de CloudSession ou reaproveitar `stageSection` com uma nova chave. As duas últimas opções acoplariam o módulo à política e ao documento incorretos.

### 3. Repository local e unidade de durabilidade

Usar IndexedDB nativo em banco exclusivo `my-hub-time-tracker`, versão física inicial 1, com todos os registros particionados por Google subject. A versão física do banco, `schemaVersion` do documento e versão SemVer da aplicação são independentes. Stores propostas:

| Store | Conteúdo |
| --- | --- |
| `accounts` | Estado de inicialização, revisão local monotônica, documentId/fileId, base remota confirmada, última leitura/confirmação e reserva de criação. |
| `records` | Mapa da projeção local por conta, com identidades lógicas `kind:id`, incluindo tombstones; atualizado na mesma transação da outbox. |
| `outbox` | Operações ordenadas por conta, IDs estáveis, antes/depois, revisões esperadas e vínculo ao lote preparado. |
| `attempts` | Lote imutável preparado: operações abrangidas, base, candidato, UUID de tentativa e estado de envio/confirmação incerta. |
| `conflicts` | Base, local, remoto, IDs envolvidos, motivo e decisão posterior. |
| `recovery` | Cópias recebidas conflitantes/inválidas e snapshots necessários à recuperação/resolução, sem tokens. |

Uma transação de edição grava projeção, incremento de revisão e operação da outbox juntas. Outra prepara lote e sua reserva; outra confirma base, remove apenas operações reconhecidas e reaplica edições posteriores; outra registra conflito e suas cópias. Nenhuma delas aguarda rede. Não há fallback silencioso para localStorage/memória: se IndexedDB não conclui, rejeitar o commit e manter o estado anterior, com erro utilizável. Um rascunho de UI pode permanecer volátil, sem alegar que foi salvo.

Restaurar somente após `auth.isValid()` para a mesma identidade. Banco ausente é `uninitialized`, não prova de ausência remota. Cache inválido é erro; não executar `deleteDatabase`, reset ou migração destrutiva. `versionchange` fecha conexões, `blocked` informa outra aba impedindo atualização, e `VersionError` protege contra app antigo. Migrações futuras precisam de testes e preservação de dados antes de incrementar versão física.

Transações readwrite e revisão esperada evitam perda entre abas na escrita local. Usar Web Locks por conta para exclusão de ciclos Drive na mesma origem, mantendo a transação IndexedDB como garantia dos dados locais. `BroadcastChannel` sinaliza invalidação/releitura sem carregar dados ou tokens. Sem Web Locks, bloquear envio manual/automático com orientação para usar navegador compatível; consulta e commit local continuam disponíveis. Não simular locking com timestamps. Esse mecanismo coordena abas locais e não dispositivos.

### 4. Envelope, revisões e evolução incremental de payloads

O codec do adapter serializa um envelope próprio:

```text
schemaVersion: 1
documentType: "my-hub-time-tracker"
documentId: UUID estável da biblioteca
revision: UUID da última publicação
records: mapa por kind + id, com registro versionado ou tombstone
receipts: mapa de operationId para batchId e revisões resultantes
```

Registro: `kind`, UUID `id`, UUID `revision`, `payloadVersion` e payload tipado. Tombstone: mesma identidade, nova revisão, `deleted: true` e revisão anterior. Operações guardam antes/depois e revisões esperadas, IDs independentes do nome ou instante. Datas técnicas servem para diagnóstico, nunca para escolher vencedor. Recibos de operações e tombstones são preservados sem compactação automática nesta entrega; o tamanho é observado. Não gerar ID novo ao repetir um envio.

A versão inicial define o mecanismo de registros e codecs por tipo; não fecha schemas de todas as próximas features. Implementar os dados estruturais mínimos de `category`, `activity` e `time-entry` necessários à prova de contrato e integridade, sem casos de uso de criação na produção:

- Categoria: identidade e nome. Atividade: nome, categoryId, Duration/Frequency, Time Block/Daily Task, Fixed/Flexible quando aplicável, estado Active/Completed, completedAt e originActivityId opcionais conforme sua natureza.
- Apontamento: activityId, startedAt UTC, endedAt UTC ou nulo e occurrenceRef opcional. Duração deriva dos instantes; os dois critérios usam a mesma estrutura de execução, permitindo a evolução de BR-021 sem migrar intervalos.
- Referências de ocorrência são valores estáveis independentes da data remarcada. O contrato reserva identidade de série e chave da posição original; #16 definirá o codec de planejamento e sua geração. Um apontamento com vínculo exige que o codec correspondente esteja suportado e que as referências sejam verificáveis; as provas atuais de execução aberta usam registros espontâneos, sem fabricar séries.
- Planejamentos, suas versões/exceções e favoritos entram por codecs versionados nas respectivas features. A estratégia é conservar versões históricas de configuração e exceções por identidade, sem regravar versões antigas nem materializar ocorrências; algoritmo de recorrência, scopes de edição e payload exato ficam em #16. A ordem de favoritos fica em #19. Testes de round trip podem injetar um codec de fixture de configuração histórica, sem habilitá-lo na composição de produção.

Tipo ou payloadVersion desconhecido coloca a cópia em modo bloqueado para escrita, preservando seu conteúdo; uma versão antiga da aplicação não publica um envelope incompleto sobre dados novos. Campos extras de formatos suportados são preservados pelo codec e participam da comparação, inclusive extensões do envelope; divergência incompatível em extensões também bloqueia. Não usar conversão por cast como validação, nem converter payload inválido em lista vazia.

Cada recibo contém batchId e transições por chave de registro (revisão anterior, revisão resultante e indicação de exclusão), sem depender de data. Transições posteriores preservadas nos recibos permitem verificar que a revisão resultante é ancestral da revisão corrente, inclusive após exclusão. Uma resolução de conflito registra os predecessores dos dois ramos escolhidos como resolvidos; não apagar recibos de operações reconhecidas ao publicar outro lote.

IDs de operações e recibos não substituem comparação do conteúdo: mesma revisão com payload diferente é corrupção/conflito. Para reconhecer uma tentativa, conferir operationId e transições esperadas e, se a revisão resultante ainda é a corrente, comparar também seu payload com o efeito preparado. Se foi superada, exigir caminho de transições consistente até o estado corrente. Sem prova suficiente, preservar tentativa para conferência, em vez de reenviar cegamente ou declarar sucesso. Não atribuir aos recibos proteção contra adulteração deliberada externa.

### 5. Documento Drive e criação repetível

Nome de apresentação `my-hub-time-tracker.json`; MIME `application/json`; marcador `appProperties.myHubDocument = time-tracker-v1`. DocumentoType e documentId no corpo conferem sua natureza. Não localizar pelo nome nem por dados de Mangás. Manter fileId/webViewLink apenas nos metadados locais da conta; não incluir token no link e não alterar permissões de compartilhamento.

Na descoberta, consultar marcador com `trashed=false`, percorrer paginação e exigir busca completa com exatamente um candidato. Zero candidatos significa ausência somente para conta ainda sem documento conhecido. Duplicidade, `incompleteSearch`, respostas inválidas e falhas HTTP não significam ausência. Após vínculo conhecido, mudança de fileId/documentId ou 403/404 é problema de acesso/ciclo de vida e bloqueia recriação automática. Não excluir, mesclar ou escolher arquivos duplicados automaticamente.

Inicialização é ação explícita no módulo após consulta bem-sucedida comprovar ausência. Gravar intenção e documentId localmente, reservar um fileId por `files.generateIds`, persistir a reserva antes de POST e reler a descoberta antes de enviar. O multipart inicial contém o envelope válido vazio, marcador e ID reservado. Esse documento é armazenamento real, não amostra nem cadastros demonstrativos. Na perda de resposta, consultar ID reservado e descoberta; um 409 exige ler e validar o arquivo existente, nunca escolher outro ID automaticamente. IDs pré-gerados e repetição sem duplicação são documentados pelo [Google](https://developers.google.com/workspace/drive/api/guides/manage-uploads#use_a_pre-generated_id_to_upload_files).

Atualizações usam o fileId conhecido e upload do JSON validado. Antes de cada escrita, guardar o snapshot remoto lido e o candidato de envio no IndexedDB; após o envio, reler e validar. Não depender das revisões antigas do Drive como backup: [revisões de blob podem ser removidas pelo provedor](https://developers.google.com/workspace/drive/api/guides/manage-revisions). Se não for possível guardar localmente as cópias necessárias à recuperação, não escrever.

Usar upload simples/multipart para documento até 4 MiB UTF-8, limite técnico conservador abaixo dos 5 MB indicados para uploads pequenos; medir bytes no adapter. Acima disso, bloquear envio com dados locais preservados e registrar necessidade de evolução, sem truncar registros ou remover tombstones/recibos para caber. Não adicionar upload resumível nesta etapa.

### 6. Mescla em três vias e invariantes

Comparar `B` (última base confirmada conhecida), `L` (projeção local das intenções ainda não confirmadas) e `R` (remoto recém-lido), por identidade de registro. Comparação determinística inclui payload, revisão e exclusão. Ausência e tombstone são distintos.

| Comparação | Resultado |
| --- | --- |
| L = R | Manter uma cópia; reconhecer apenas operações cujo efeito esteja comprovado. |
| L = B, R mudou | Adotar mudança remota. |
| R = B, L mudou | Aplicar mudança local. |
| Criações independentes com IDs diferentes | União, se satisfaz invariantes. |
| L e R mudaram a mesma identidade com efeitos diferentes | Conflito de registro; não mesclar campos automaticamente. |
| Mesma identidade com revisão igual/conteúdo diferente | Conflito de integridade. |
| Tombstone versus registro anterior sem edição local | Exclusão prevalece; cópia antiga não ressuscita registro. |
| Exclusão versus edição divergente | Conflito explícito. |
| Registro existente na base ausente em uma cópia, sem tombstone | Divergência/integridade; não interpretar a ausência como exclusão nem sobrescrever silenciosamente. |
| Base desconhecida com divergência não comprovadamente independente | Conflito conservador; não inferir ordem por data. |

Os recibos remotos permitem reconhecer primeiro operações confirmadas de uma resposta perdida; depois rebasear operações posteriores. Conferir transições sem ciclos/contradições, inclusive revisões intermediárias de várias operações do mesmo lote. No reconhecimento, nunca substituir a projeção com edições posteriores pela base antiga. Sem uma base compatível não escolher a cópia mais nova pelo relógio. Alterações iguais só são deduplicadas se identidade/revisão e efeitos forem compatíveis; nomes iguais com UUIDs diferentes não são a mesma entidade automaticamente.

Validar candidato completo após a mescla: chaves/IDs e referências válidas; categoria/atividade exigidas; unicidade de nomes conforme BR-064; origem sem referência inválida; intervalos reais com fim estritamente posterior, no máximo um aberto e ausência de sobreposição. Intervalos são `[início, fim)`, aceitando adjacência; um aberto se estende até infinito para detectar colisão. Blocos planejados sobrepostos não são colisões reais. Dados temporais persistidos usam UTC; regras de horário futuro na entrada de usuário serão de #18, sem usar relógio deste dispositivo para ordenar dados remotos.

Não rejeitar apontamentos históricos de uma atividade agora concluída nem criar novos por decorrência da mescla. Quando codecs de planejamento estiverem presentes, validar referências às versões/exceções e a recuperação histórica; não calcular recorrências na sincronização. Até lá, formatos desconhecidos bloqueiam escrita, e o contrato de extensão é exercitado com fixtures. A existência de restrições distintas de campos cadastrais continua no refinamento de #13, sem transformar estes codecs em telas de cadastro.

Dois registros válidos separadamente podem formar uma união inválida, por exemplo duas execuções abertas, intervalos sobrepostos ou exclusão de categoria referenciada por uma criação remota. Tratar como conflito de conjunto, não como erro descartável do último registro. Bloquear toda a publicação do candidato até resolução, inclusive escritas independentes nesse ciclo; preservá-las na fila.

### 7. Ciclo durável de sincronização e recuperação

```mermaid
flowchart TD
    L[Commit local integral] --> P[Pendência durável]
    P --> G{Identidade, autorização e módulo ativos?}
    G -->|Não| W[Aguardar condição ou ação do usuário]
    G -->|Sim| R[Ler remoto e reconhecer recibos]
    R --> M[Mesclar e validar estado completo]
    M -->|Conflito| C[Preservar versões e bloquear envio]
    M -->|Igual ao remoto| A[Confirmar leitura e intenções comprovadas]
    M -->|Mudança válida| B[Persistir lote e cópias de recuperação]
    B --> S[Enviar e reler]
    S -->|Confirmado| A
    S -->|Falha ou divergência| U[Preservar tentativa e conferir antes de repetir]
```

Cada ciclo captura um conjunto finito de operationIds e uma revisão local. Persistir o lote imutável antes da rede. Edições durante o envio entram em novas operações, nunca alteram o lote. Após confirmação, em uma transação: conferir revisão local, atualizar base, retirar somente intenções comprovadas e reaplicar as posteriores com validação. Se a revisão mudou, recalcular usando o estado atual antes de confirmar. Falha nesse commit mantém lote anterior recuperável.

Uma tentativa enviada sem resposta fica `uncertain`, sobrevive ao refresh e deve ser relida antes de qualquer retransmissão. Se há recibos e efeitos válidos já aplicados, concluir sem nova escrita. Se o remoto ficou diferente, reconciliar sobre a base original; nunca mudar silenciosamente o conteúdo de um batchId já enviado. Um novo candidato recebe novo batchId, preservando operationIds originais ainda não confirmados. Comparação de candidato igual ao remoto evita PATCH redundante; uma consulta sem alteração não fabrica operação.

Acionamentos: commit local; ativação/retorno ao módulo; retorno da rede; foco/visibilidade depois de `auth.refresh()`; autorização concluída enquanto o módulo está ativo; botão de repetir. Debounce de 750 ms para alterações próximas, coalescência de eventos de leitura e apenas um ciclo por conta. Sem intervalos de polling. Ausência de pendências permite apenas a leitura motivada pelo evento; não grava para marcar horário de consulta. Ao sair do módulo/ocultar aba, cancelar timers; chamadas já enviadas seguem a política de geração e confirmação. Retomar ao reativar.

Falhas transitórias: rede, 429, 403 com motivo de quota e 5xx. Usar `Retry-After` quando fornecido e backoff com jitter, base 1 s, teto 60 s, até cinco retentativas por episódio; mostrar próximo estado de espera. Depois aguardar evento relevante ou ação explícita. Persistir contador/nextAttemptAt quando houver tentativa pendente para que refresh não zere o limite. 401/expiração aguardam reconexão explícita; 403 de permissão, 404 conhecido, schema inválido, ambiguidade e conflito interrompem automação até ação pertinente. Não classificar todo 403 como quota.

Limite deliberado: leitura anterior e releitura posterior não constituem compare-and-swap entre dispositivos. A [referência de files.update](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update) não estabelece aqui uma pré-condição de atualização por revision do JSON, e a [migração v2/v3](https://developers.google.com/workspace/drive/api/guides/v2-to-v3-reference) remove o campo File.etag. Este design não pressupõe suporte atômico a If-Match no upload. Uso suportado é sequencial: aguardar confirmação no dispositivo anterior e conferir no próximo. Corridas detectadas preservam snapshots e interrompem; uma corrida fora dessa janela ainda pode escapar. Não prometer colaboração/exclusividade global nem afirmar que releitura elimina todas as corridas.

### 8. Conflitos preservados e decisão manual

Persistir base, versões candidatas, fila e motivo antes de trocar a visão confirmada. Nenhuma combinação inválida é enviada. O conflito sobrevive a reload; manter consulta da última visão local válida com indicação de bloqueio, sem adotar silenciosamente uma das cópias.

A UI de recuperação mostra os registros afetados de “este dispositivo” e “Drive”, sua diferença legível e motivo, e permite adiar ou selecionar explicitamente a versão para cada identidade/grupo dependente. O grupo inclui os registros necessários à integridade; alterações independentes ficam fora da seleção e são preservadas. Não oferecer “remoto vence” ou “local vence” para todo o documento. A decisão é pré-visualizada e validada antes da confirmação. Se a resolução remover um registro, isso é uma exclusão explícita com tombstone; quando envolver apontamento, exigir a dupla confirmação de BR-082. Não excluir categoria/atividade referenciada para tornar um candidato válido nem alterar históricos implicitamente.

Conflito entre registros diferentes pode exigir selecionar qual ramo manter para o grupo. Remover a proposta rejeitada exige mostrar todos os fatos afetados; se não há seleção válida suportada, manter bloqueado, em vez de oferecer editor genérico de JSON ou supor uma correção de negócio. A decisão cria nova operação integral, preserva as cópias originais em `recovery` e é novamente comparada com o remoto antes do envio. Mudança remota no intervalo reabre o conflito. O cancelamento de qualquer confirmação não modifica fila, cópias ou documento.

### 9. Estado observável e homologação sem dados fictícios

Expor `getSnapshot`/`subscribe` no controlador composto, sem depender de React. O snapshot distingue disponibilidade local (`uninitialized`, `ready`, `error`), progresso (`idle`, `pending`, `syncing`, `synced`, `error`, `conflict`), quantidade de pendências e motivo de pausa (sem Drive, offline, aba inativa, backoff, incompatibilidade). `lastRemoteReadAt` e `lastConfirmedAt` são distintos; nenhum booleano isolado equivale a “tudo salvo”.

TimeTrackerPage mantém título e evolução gradual, acrescentando estado acessível com mensagens de usuário: “Salvo neste dispositivo”, “Aguardando envio ao Drive”, “Sincronizando”, “Confirmado no Drive” e causa de atenção. Oferecer somente ações aplicáveis: “Ativar armazenamento do Time Tracker” após ausência confirmada; “Conferir sincronização”/“Tentar novamente”; link para Conexão; link para documento próprio após leitura válida; resolução de conflitos. Preservar temas, foco e layout desktop/mobile. Não expor nomes de stores, revisions internas ou JSON no fluxo comum.

Roteiro real desta entrega: em A, autorizar a mesma conta pela Conexão, abrir Time Tracker, confirmar ausência, ativar armazenamento e aguardar confirmação por releitura. Abrir o documento vazio real pelo link. Em B, entrar/autorizar a mesma conta e recuperar a inicialização do mesmo arquivo. Refresh em A preserva o estado local, sem token Drive persistido; reconectar e conferir não cria outro arquivo. Não disponibilizar `stageProbe`, gerador de entidades ou botão de check-in como prova do novo contrato.

Operações de negócio, apontamento aberto, colisões e fila offline com alterações reais são comprovados por testes com fixtures injetadas fora da entrada de produção. A verificação funcional real de check-in/out entre dispositivos continua em #18. Não afirmar que a consulta de um documento vazio prova todos os comportamentos de negócio futuros.

### 10. Testes, observabilidade e cotas

| Issue | Evidência |
| --- | --- |
| AC-01 | Regras de importação e suíte comum de contrato com adapters em memória/IndexedDB; domínio/aplicação sem imports físicos. |
| AC-02 | IndexedDB real e transporte simulado inspecionam owner, marcador, nome e ausência de gravação em `my-hub.json`/cache legado. |
| AC-03 / AC-04 | Estados antes/depois de commit, debounce, offline, refresh, crash entre etapas e falha de quota/transação; outbox durável. |
| AC-05 | Dois contextos de navegador com storage separado e remoto simulado comum, em uso sequencial; união independente e execução aberta de fixture. Inicialização vazia em dois dispositivos reais pelo titular. |
| AC-06 | Resposta perdida em POST/PATCH, 409, releitura divergente, falha da confirmação local e novas edições durante envio; não duplicar fileId/operationId. |
| AC-07 | Matriz três vias, relógios divergentes, edição/exclusão, tombstones, falta de base, duas execuções abertas, intervalos, referências e resolução cancelada/confirmada. |
| AC-08 | A→B durante autorização, leitura, debounce, escrita e commit; logout entre abas; geração capturada nunca usa token da nova conta. |
| AC-09 | JSON inválido, schema/payload desconhecido, extras, duplicidade, paginação incompleta, 403/404 de documento conhecido e troca de documentId. |
| AC-10 | Contagem de chamadas por endpoint/status, bytes, retry/backoff e zero escrita sem mudança; verificação manual do projeto gratuito/cotas reais. |
| AC-11 | Suítes existentes de Auth, CloudSession, DriveStorage, cache, useDriveActions, Mangás e Conexão; conectar/reler não envia Mangás. |
| AC-12 | Suítes de contrato, unidade, integração e navegador, com fixtures somente de teste e roteiro de homologação delimitado. |

Usar `fake-indexeddb` somente como devDependency para testes de abort/commit e contrato; validar transações, refresh e concorrência também em IndexedDB real no Playwright, pois jsdom não reproduz a persistência de navegador. Testar idempotência da mescla, igualdade local/remoto sem escrita e invariantes dos candidatos. A suíte local usa a fixture Auth e intercepta Drive; nunca expor seeds/controladores em `window` do bundle de produção nem usar a fixture contra `PLAYWRIGHT_BASE_URL` público. Testar claramente a nova política no cenário antes denominado “abrir Time Tracker não opera Drive conectado ou desconectado”.

Métricas locais: contagem por método/endpoint/status, bytes, duração de ciclo, pendências e retentativas. Não registrar payload, título, nome de atividade, token, subject ou URLs de arquivos privados. Inspecionar o artefato para ausência de seeds privados e mecanismos exclusivos de teste.

A [documentação REST do Drive](https://developers.google.com/workspace/drive/api/guides/quotas) consultada em 2026-12-27 informa 325.000 unidades/minuto por usuário/projeto e 1.000.000 por projeto; esses valores não comprovam a configuração do projeto usado. Medir chamadas reais e estimar unidades pelos métodos atuais, separando bootstrap, leitura sem alteração, envio e retry. Não reutilizar os 650 da issue como custo fixo deste adapter: cache de fileId, descoberta e reserva de ID alteram a sequência. Registrar a configuração efetiva gratuita e limites com o titular antes da homologação; não solicitar aumento, habilitar billing ou migrar plano.

## Risks / Trade-offs

- [Extração de autorização afetar o legado] → manter fachada e contratos existentes, testes de caracterização e separar erro de documento de validade da credencial.
- [Reconciliação produzir dados inválidos apesar de registros diferentes] → validar o estado inteiro, persistir ambas as versões e bloquear publicação.
- [Drive sem exclusão mútua distribuída] → uso sequencial explícito, cópias locais antes do envio e detecção conservadora; nenhuma promessa de proteção absoluta contra corridas simultâneas.
- [Evicção/limpeza do navegador] → persistência local não é backup nem proteção contra perda física; confirmar no Drive antes de alternar dispositivos. Falha de commit nunca recebe confirmação local.
- [Crescimento de recibos/tombstones/recovery] → observar tamanho, limite de envio com erro preservando dados e evolução futura motivada por medição; nenhuma purga automática destrutiva.
- [Cliente antigo não entender tipos futuros] → bloqueio por versão/codec desconhecido, sem downgrade destrutivo. Cada feature adiciona codec e migração explícitos quando necessários.
- [Mocks confundidos com prova real] → separar os resultados de contratos/fixtures da inicialização vazia real; check-in/out real somente em #18.
- [Sem Web Locks] → consulta/commit local continuam disponíveis; envio fica bloqueado com explicação, evitando fallback que prometa exclusão sem garanti-la.

## Migration Plan

1. Na implementação em `dev`, confirmar aceite da fundação e versão 1.1.0 já aprovada. Não incorporar `docs/frontend/` não rastreado nem outras alterações alheias. Criar apenas as novas estruturas e extrair autorização com compatibilidade da fachada.
2. Não importar dados de Mangás, não regravar `my-hub.json` e não migrar sua fila. O banco Time Tracker nasce independente; documentos só são criados pela ativação explícita após ausência confirmada. Não criar arquivo no planejamento, login ou navegação sem essa intenção.
3. Alinhar `package.json` e versões raiz/`packages['']` de `package-lock.json`; selecionar somente esta change em `.release.json`. Identificação pública continua derivada do build. Redigir ADR e contrato próprios em `docs/`, indexar e registrar evidências sem atualizar artificialmente a referência documental histórica nem solicitar tag documental.
4. Executar Node 22, instalação por lockfile, lint, tipos, testes, release, build, Playwright e `openspec validate ... --strict`. Após implementação/checks, abrir imediatamente PR `dev` → `main` com vínculo à #15, resultados e roteiro: `npm ci`, `npm run dev -- --host 127.0.0.1` e validação de inicialização/estado/refresh, além das suítes de fixture. Não esperar homologação para abrir o PR.
5. Cada fix relatado no ciclo incrementa patch de pacote, lockfile e alvo no mesmo PR e repete verificações afetadas. Merge exclusivo do titular; produção valida o commit final, cria tag `v<versão-final>` e publica no mesmo workflow. Não criar tag antes do merge, mover tag ou gravar versão em `main`.
6. Conferir URL, rodapé/version.json, SHA, tag e execução; registrar consumo e limites efetivos com o titular. Homologar inicialização real entre computador/celular, isolamento e regressão de Mangás; obter aceite explícito antes de #13.

Recuperação usa o workflow existente de versão identificada, sem mover tags. Voltar para 1.0.0 oculta o armazenamento novo, mas não remove banco ou documento Time Tracker; sua recuperação ocorre ao voltar a uma versão compatível. Um rollback depois de dados/formatos futuros não autoriza migração reversa ou limpar IndexedDB. Cópias de conflito permanecem por conta para retomada; não implementar purga/backup remoto adicional nesta entrega.
