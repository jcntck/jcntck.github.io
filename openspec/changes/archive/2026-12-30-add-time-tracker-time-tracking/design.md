# Design — Time Tracking 1.5.1

## Context

Motivação e fronteira desta entrega: [proposal.md](proposal.md). O código foi inspecionado na base `c3b54158985fb1604aaeeb23731ae29673d108a8`, aplicação 1.4.1, já com o arquivo administrativo de Calendar Interface integrado pelo titular. Não há change ativa anterior nem PR dev → main aberto na consulta inicial. A homologação funcional da 1.4.1 segue pendente na [issue #17](https://github.com/jcntck/jcntck.github.io/issues/17) e no [relatório](../../../../docs/releases/1.4.1.md); planejar #18 não libera sua implementação.

Observações do código, distintas das adições propostas:

| Área inspecionada | Contrato existente | Extensão planejada |
| --- | --- | --- |
| `domain/model.ts` | `time-entry` v1 com activityId, startedAt, endedAt; UTC, exclusividade, histórico Completed fechado | Tipo/comandos explícitos, validação de futuro na mutação, erros identificando conflitos |
| `domain/scheduling-validation.ts` e `scheduling.ts` | Vínculo opcional `{scheduleId, ruleId, nominalDate}`, resolução histórica e preservação em edições de série | Seleção contextual e uso real desses vínculos; conservar o validador composto |
| `application/controller.ts` e `ports.ts` | Baseline de registros, commit integral, fila, receipts, merge por base/revisão, resolução e recovery | Reutilizar fluxo e reforçar cenários reais de apontamento; não criar outro sincronizador |
| `adapters/indexeddb.ts`, `codec.ts`, `drive.ts` | Banco físico 1, envelope 1, payloadVersion 1, documento próprio e validação injetada | Mesmo formato, validadores compartilhados e round-trip de apontamentos/tombstones reais |
| `domain/civil-time.ts` e `adapters/civil-time.ts` | Port civil e implementação Temporal; `resolve` usa política compatible para previsão | Operação factual com rejeição de lacuna e escolha de offset repetido, sem mudar Scheduling |
| `CalendarPage.tsx`, `calendar/model.ts`, `TimeGrid.tsx` | Calendário de previsão, fragmentação por dia/DST, formulários de planejamento | Projetar fatos separadamente, sem tratar entrada como ocorrência planejada ou habilitar seus gestos |
| `TimeTrackerPage.tsx`, `ActivityCatalog.tsx`, `ScheduleEditor.tsx`, `src/shared/session/hub.ts` | Rotas privadas, ciclo de vida por conta, padrões de formulário, estado de sincronização | Serviço de tracking, Apontamentos e resumo de execução ativa |
| `tests/browser/fixtures/calendar-support.ts`, testes de domínio/aplicação/adapters | Clock/IDs controlados, transporte sintético, IndexedDB real e cenários entre contextos | Testar check-in/out, exclusão e concorrência; separar prova controlada de uso real do Drive |

Os [documentos de produto](../../../../docs/product/time-tracker/README.md), BR-026–037/056/060/061/079–083/090, UF-03/05/06 e as issues #13/#15/#16/#17/#18 delimitam o comportamento. #19 e #20 são consumidores futuros; a criação mínima da UF-05 e a troca da BR-033 pertencem à #19, conforme o escopo específico da #18. As specs vigentes de Storage, Activities e Scheduling já exigem tombstones, exclusividade e preservação histórica. Apenas as proibições provisórias de execução em Calendar e na entrada do módulo precisam de deltas, preservando seus cenários anteriores.

## Goals / Non-Goals

**Goals:** concentrar regras de fato no domínio, comandos em serviço independente de UI/armazenamento e persistência no controlador existente; tornar cada confirmação revisável e recuperável; manter a distinção entre fato fechado, parcial aberto e previsão. Testar invariantes no estado completo, inclusive registros fora da janela exibida.

**Non-Goals:** outro adapter/backend/banco, duração persistida, snapshots de tela, tabelas de ocorrência ou relatório, troca em operação única, motor de Quick Actions, lock distribuído, correção em cascata ou reconstrução de fatos ausentes. Infraestrutura continua gratuita e sem mudança de cobrança.

## Decisions

### D1 — Continuar o registro factual já suportado

Definir `TimeEntry` tipado no domínio para o payload existente: activityId, startedAt UTC, endedAt UTC ou null e occurrenceRef opcional. Preservar UUID, envelope, payloadVersion e campos desconhecidos compatíveis ao modificar o registro. Não persistir duração, status visual, fragmentos ou contador de dias. `endedAt === null` identifica execução aberta; atividade Active é elegibilidade cadastral e não significa estar em execução.

Atividade e vínculo de entrada existente permanecem imutáveis no formulário de correção desta versão; ele corrige início/fim, não reclassifica o fato. Entrada fechada usa sempre fim explícito; encerrá-la não cria outra entrada. Na retomada, novo UUID e mesmos activityId/occurrenceRef explícitos, sem reabrir nem substituir a entrada anterior. Referências históricas continuam resolvíveis após remarcação/cancelamento de previsão; não materializar ocorrências para vinculá-las.

Alternativa considerada: entidade separada de sessão/temporizador e duração acumulada. Descartada porque duplicaria o contrato existente, exigiria migração e tornaria inconsistentes retomadas/interseções.

### D2 — Integridade sobre intervalos absolutos e clock injetado

Criar regras de tracking compostas com `schedulingRules`, não um mapa que perca validadores de schedule. O mesmo conjunto de validadores será fornecido ao controlador, codec e IndexedDB na composição do Hub. Reutilizar validação estrutural integral; enriquecer a detecção de sobreposição com IDs/atividade/limites para erros legíveis e navegação ao apontamento conflitante. Ordenar valores numéricos dos instantes, sem depender de representações textuais com precisões diferentes.

Validar criação/correção/check-out contra um `now` capturado para o comando: startedAt ≤ now; endedAt ≤ now quando presente; endedAt > startedAt. Injetar relógio e IDs; não obter hora por chamadas de rede. Campo não editado com opção Agora captura a confirmação, não a abertura do diálogo; campo editado conserva o instante revisado. A prévia informa essa distinção e o comando revalida contra o relógio atual.

Sobreposição usa `[início, fim)`, com fim `+∞` para aberto. Validar contra todos os registros não excluídos da conta, ignorando somente a identidade que está sendo editada. Adjacência é válida e conflitos planejados não entram nesse teste. Um novo aberto nunca é permitido enquanto houver outro, mesmo da mesma atividade. Duração UTC em milissegundos evita arredondamento nos fatos; apresentação pode usar horas/minutos sem alterar valores. Não impor limite artificial de duração ou check-out à meia-noite.

Exigir Active na criação local, incluindo retroativo; correção/exclusão de histórico fechado Completed não chama `requireActive` nem altera períodos de conclusão. Aplicar proteções no serviço e na transição local, para evitar bypass pelo commit genérico. Leitura/reconciliação deve aceitar histórico fechado de atividade que foi concluída após o registro. Invariantes estruturais e exclusividade valem também no remoto; restrição de futuro contra o relógio atual é de comando, não motivo para apagar/rejeitar cópia histórica só porque B tem clock atrasado. Sinalizar incoerência de relógio e bloquear comandos inválidos; não corrigir instantes automaticamente nem usar clock para desempatar merge.

Alternativa considerada: verificar apenas a grade visível ou usar tempo planejado como término. Descartada por permitir colisões fora da tela ou inventar fatos.

### D3 — Conversão factual explícita e precisão preservada

Estender o port civil com resolução de data/hora factual: lacuna retorna erro; repetição retorna opções de offset/UTC e exige seleção. Implementar isso no adapter Temporal existente; domínio/aplicação não importam a biblioteca física. Manter `resolve` de previsão inalterado: #16 permite avançar lacuna e escolher primeira repetição, mas um fato não pode ter seu instante silenciosamente ajustado.

Formulários usam datas de início/fim independentes, fuso selecionável com nomes legíveis, datas pt-BR e resumo com dia seguinte/offset quando necessário. Entrada manual tem precisão de minuto; Agora preserva segundos/milissegundos. Guardar UTC original e marcadores de campos editados: consultar/trocar fuso/salvar sem edição não arredonda; editar só uma borda conserva a outra. Uma nova borda manual converte o minuto informado para segundos/milisegundos zero. Fuso é contexto de entrada/consulta, não substitui UTC nem cria preferência de conta persistida nesta entrega.

Alternativa considerada: aplicar a política compatible de recorrência a fatos. Descartada pelo risco de converter hora inexistente em execução que o usuário não informou.

### D4 — Associação determinística, confirmada pelo titular

Decisão de produto desta sessão: **“Sim, usar esse critério”** para Time Blocks contendo o check-in e Daily Tasks da data do check-in no fuso do planejamento; ocorrência explicitamente escolhida pode estar fora do horário previsto. Esse refinamento resolve a expressão “atividade e contexto” da issue/BR-056 sem depender de proximidade arbitrária.

O serviço recebe modo de associação `auto`, `explicit(ref)` ou `spontaneous`. Em auto, projeta somente janelas finitas no início informado, pelos projetores existentes e respectivas zonas; inclui bloco overnight/remarcação de fora da janela e Daily Tasks na data civil de cada origem. Deduplicar por refKey; excluir cancelamentos, `issue` e atividades diferentes. Não escolher “a mais próxima” nem limitar aos blocos visíveis. Sem candidata: espontâneo; uma: mostrar vínculo automático; várias: devolver candidatas para escolha ou espontâneo sem commit. Após escolha, baseline e referência são conferidos na execução.

Na opção Agora, revalidar as candidatas no instante da confirmação: se o vínculo/resumo mudaria pela borda temporal, retornar à revisão antes de gravar. Alterar manualmente o início refaz a associação na criação. Correção posterior não reatribui vínculo automaticamente. Seleção explícita valida mesma atividade, existência histórica e condição não cancelada/não inválida ao criar; uma previsão cancelada posteriormente continua recuperável no histórico do fato.

Alternativa considerada: qualquer ocorrência do mesmo dia ou tolerância em minutos. A primeira foi apresentada ao titular, que escolheu o critério acima; a segunda não tem limite de produto aprovado e poderia criar associação errada.

### D5 — Serviço de aplicação e revisão antes do commit

Acrescentar `TrackingService` em `application/tracking.ts`, com comandos start, stop, createClosed, correct e delete, clock/IDs/port civil injetados e preparação de prévia sem escrita. Os nomes finais podem acompanhar o padrão do módulo sem mudar o contrato. Injetar no Hub ao lado de ActivityService/SchedulingService; não dar à UI acesso direto aos adapters.

Usar `{documentId, records}` como baseline e o revision local atual: metadados de confirmação não invalidam registro equivalente, mas outra edição exige nova revisão. Ler e validar novamente antes de `controller.commit`; depender da comparação transacional para colisões entre abas. Todos os comandos geram no máximo uma operação local; somente sucesso do evento complete do Repository permite fechar formulário e informar salvamento. Cancelamento/no-op não chama commit; submit fica bloqueado durante o comando. Falha mantém estado anterior e rascunho só da mesma identidade. Não implementar a troca start+stop da #19, embora o controlador já suporte operações compostas.

Alternativa considerada: UI montar diretamente as mutações. Descartada por duplicar guardas temporais e deixar #19 sem uma fronteira reutilizável.

### D6 — Exclusão como tombstone com duas confirmações e recuperação

Reutilizar `deleted:true`, nova revision e previousRevision igual à revisão anterior. Conservar payload original e metadados compatíveis no tombstone. Sua presença mantém identidade e recuperação, enquanto consultas/validação de intervalos ignoram o registro excluído; excluir aberto libera a execução apenas após sucesso local, sem fabricar endedAt. Não há expurgo, botão de restaurar nem remoção de tombstones automática.

Interação: Excluir abre resumo contextual; Continuar revisa atividade, início/fim ou Em andamento e efeito de parar de contabilizar; a segunda tela exige nova confirmação explícita para Excluir definitivamente da consulta. Avisar que a remoção sincroniza e mantém informação para recuperação, sem alegar apagamento físico completo. Cada confirmação fica vinculada ao ID/revisão/base; se os dados mudarem, reiniciar revisão. Nenhuma das telas anteriores à confirmação final cria operação.

Reconciliação mantém a regra three-way existente: exclusão contra cópia base inalterada conserva tombstone; exclusão contra edição divergente ou sem base confiável bloqueia para escolha manual. O guard de commit impede restauração silenciosa. A resolução existente preserva versões e só aceita combinação válida; qualquer descarte de apontamento exige novamente confirmação de exclusão. Não aplicar política de exclusão de Mangás, que tem outros critérios. Testar cadeia de recibos até tombstone, resposta perdida, edição posterior à tentativa e reentrada de dispositivo antigo; não eleger vencedor pelo relógio.

Alternativa considerada: apagar o registro ou manter lista separada de IDs removidos. A primeira perde prova contra ressurreição; a segunda duplica um mecanismo já entregue.

### D7 — Recuperação e conflito conservadores no sincronizador existente

O apontamento aberto é derivado dos registros não excluídos e volta de IndexedDB após identidade válida; relógio só muda visualmente a duração parcial. Recuperação B requer A aguardar confirmação no Drive e B autorizar a mesma conta/reler antes de operar. Refresh mantém login conforme infraestrutura existente, mas não restaura token Drive; orientar Reconectar quando aplicável. Salvar sem Drive sobre base utilizável mantém fila durável.

Mescla: dois abertos com IDs diferentes, fechados sobrepostos, correções divergentes no mesmo ID, exclusão contra edição e conclusão de atividade concorrente com start devem conservar base/local/remoto e bloquear publicação. Reutilizar Sincronização para comparar atividade, datas/offsets, estado aberto/excluído e escolher versões; melhorar rótulos factuais do painel atual sem construir editor assistido de intervalos. União inválida não é enviada; adiar/cancelar mantém conflito. Resolução remove versões incompatíveis somente com escolha explícita e nova validação/releitura; apontamento que precise ajuste pode ser corrigido após obter uma base íntegra. Sem ajuste automático ou garantias de transação distribuída entre leitura/escrita Drive.

Alternativa considerada: LWW ou finalizar automaticamente a execução mais antiga. Ambas perderiam intenção/histórico e contrariariam #15/#18.

### D8 — Apontamentos e execução ativa acessíveis, sem antecipar Quick Actions

Adicionar `/#/time-tracker/entries` e submenu Apontamentos, mantendo Calendário como entrada padrão. Página com consulta por interseção, filtro de atividade, período padrão da semana atual, ordenação por início decrescente e desempate por ID, paginação 20 e ações Iniciar, Registrar intervalo, Finalizar, Corrigir e Excluir. O aberto aparece em resumo separado da paginação/período; se estiver na tabela, as duas representações usam o mesmo ID. Um formulário compartilhado atende a página e os acessos do calendário. Atividades são selecionadas do catálogo existente; cadastro mínimo inline e favoritas ficam na #19.

No calendário, adicionar ação Iniciar aos detalhes de Time Block; Daily Task oferece acesso ao mesmo formulário sem perder a edição de planejamento por toque. O editor compartilhado pode hospedar um botão que transita para o formulário de execução, fechando o anterior; nunca abrir modais concorrentes nem salvar a previsão para iniciar. Resumo ativo acima dos controles mostra atividade, início localizado, duração parcial rotulada e Finalizar/Corrigir; aparece mesmo em semana distante. Outros gerenciamentos continuam disponíveis e Sincronização mantém a recuperação existente; painel contextual de favoritas/troca em todas as seções continua fora desta entrega.

Formulários têm revisão de atividade, vínculo e instantes, botões/contexto distintos de planejamento, labels, erro por campo/resumo, foco inicial/contido/retornado, Escape e alvos de toque. Reutilizar temas, tokens e diálogo já validado em zoom 200%. Carregamento/sem base/conflito/desconexão não são tratados como ausência de apontamentos. Bloquear gravação sem base ou com conflito/incompatibilidade; falha remota simples não impede salvar localmente. Manter privacidade da rota e limpeza por identidade do TimeTrackerPage.

Alternativa considerada: tudo em botões rápidos da grade. Descartada por antecipar #19 e não oferecer consulta/correção acessível fora do período visível.

### D9 — Fatos e previsão como camadas independentes

Adicionar um modelo de apresentação de entradas, mantendo fatos separados de Occurrence. Conforme correção solicitada pelo titular após a entrega 1.5.0, uma ocorrência com apontamento não excluído deixa de aparecer como previsão no calendário; seus fatos preenchidos a substituem. A identidade completa da referência determina a correspondência, inclusive fora da janela visível, em retomadas, overnight e horário real diferente do previsto. Espontâneos não ocultam previsões sem vínculo. Ao excluir o último apontamento vinculado, a previsão volta. Daily Task executada também deixa a região de previsão, mantendo seus intervalos reais na grade e retomada em Apontamentos.

Não reservar metades da coluna a Previsto/Real. Fatos e previsões restantes usam a largura disponível; somente intervalos independentes realmente sobrepostos compartilham faixas. Todos os dados de planejamento permanecem intactos em Planejamentos e para análise. A próxima previsão ignora as ocorrências já representadas por execução. Zero de duração aberto continua acessível no resumo, sem altura factual artificial; não há drag/resize real nem propagação para gestos de planejamento.
Reutilizar aritmética de dia/DST do modelo visual, extraindo cálculo puro de fragmentos se necessário sem converter fato em planejamento. Overnight, corte semanal e hora repetida produzem vários fragmentos do mesmo ID; horário completo/offset nos detalhes e consulta alternativa em Apontamentos. Previsão sobreposta a fato não é conflito real e não dispara aviso de execução simultânea. Daily Task continua acima da grade sem duração prevista; suas execuções são fatos horários na grade, possivelmente em outra data/fuso visível.

Clock local em memória com atualização de minuto e visibilitychange é suficiente para resumo/grade; agora padrão do comando vem do clock preciso. A posição de rolagem é mantida em ref, sem setState por evento scroll ou realimentação por efeito. Aplicar scrollTop apenas ao montar/restaurar a grade e ao comando explícito Hoje. Atualizações de relógio, confirmação remota e conteúdo não disputam a rolagem nativa. Limpar timers e manter data/scroll nos ticks.

A alternativa anterior de faixas dedicadas Previsto/Real foi rejeitada pelo titular na revisão. Substituir a representação visual não elimina previsão dos dados nem exige gravar estado de execução em ocorrência.

### D10 — Contrato temporal para consumidores, sem entregar Analytics

Funções puras de duração e interseção são compartilháveis por calendário e futuros consumidores. Para fechado E e período P, `max(0, min(E.end,P.end)-max(E.start,P.start))`; limites de dia/semana/mês/ano são convertidos do fuso de consulta para UTC separadamente, sem assumir 24h. A entrada conta em P se `P.start <= E.start < P.end`; conjunto de dias usa somente interseções positivas. Dois apontamentos no mesmo dia contam dois apontamentos e um dia distinto. Dias/fragmentos são projeções, nunca registros extras.

Aberto usa agora somente para visual parcial; não entra em agregado histórico consolidado nem se torna fechado virtualmente para #20. Testes de contrato cobrem mês/ano, domingo/segunda, leap day, UTC/Brasília/New York e bordas exatas; não adicionar tela ou persistência de relatório nesta change.

Alternativa considerada: dividir entrada por dia ou usar duração civil. Descartada por duplicar contagem e errar dias de 23/25h.

## Risks / Trade-offs

- [Uso simultâneo offline ou corrida Drive] → exclusividade só garantida no estado local/mescla; orientar uso sequencial confirmado e preservar conflitos. Não anunciar lock global.
- [Relógio incorreto ou alterado enquanto executa] → validação nos comandos, clock injetado, parcial rotulada; não tornar duração negativa um fato nem corrigir o UTC salvo. Orientar conferir relógio/corrigir manualmente.
- [Input factual e política de DST distintos da previsão] → port e erros específicos, teste dos dois offsets e regressão da política de Scheduling, sem mudança silenciosa.
- [Perda de precisão ao reabrir formulário] → UTC original e campos editados; no-op e teste de borda com milissegundos.
- [Associação errada por zona, fronteira ou remarcação] → critério confirmado D4, projeção finita por início/zona, deduplicação, baseline e revisão se candidata muda.
- [Ressurreição ou expurgo prematuro] → tombstone/revisões/recibos mantidos e conflito explícito sem base; recuperação preservada. Crescimento do documento é aceito, sem política de compactação nova.
- [Muitos registros/aberto muito antigo] → consultas e fragmentação só na janela visível, ordenação única por snapshot, paginação, resumo ativo independente; medir 10.000 entradas/200 itens visuais sem expansão desde o início de um aberto antigo.
- [Sobreposição visual entre previsão/fato, blocos curtos e DST] → camadas e rótulos distintos, alvos de detalhes e página alternativa; capturas claro/escuro, toque/teclado e zoom.
- [Clientes antigos/abas abertas] → atualizar abas/dispositivos antes de usar; preservar campos desconhecidos compatíveis e bloquear versões não entendidas. Não anunciar downgrade como seguro só por manter schema 1.
- [Ambiente sintético confundido com homologação] → evidências de testes controlados separadas do teste real Google/Drive em computador/celular, cotas e aceite do titular.

## Migration Plan

1. **Agora: planejamento apenas.** Entregar esta change e índice documental por PR dev → main com referência #18 sem encerramento. Não mudar código, pacote/lockfile, specs principais, `.release.json` ou `docs/release.json`; não pedir tag documental nem deploy.
2. **Antes de aplicar:** novo pedido explícito, homologação da 1.4.1 registrada, branch dev e alvo 1.5.0 confirmados pelas fontes existentes. Revalidar a base caso o código evolua. As alterações locais alheias em `docs/templates/issue-workflow.md` e `docs/frontend/` ficam fora do PR deste planejamento.
3. **Implementação autorizada:** adições compatíveis sobre os formatos atuais; preservar documentos/fila/base/recuperação sem reset ou migração destrutiva. Usar o mesmo conjunto de validadores no codec/controlador/IndexedDB. Testar round-trip das fixtures 1.1–1.4 e desconhecidos; se implementação revelar necessidade de novo formato incompatível, revisar o design antes de alterar versões de armazenamento.
4. **Entrega de aplicação:** alinhar alvo/pacote/lockfile a 1.5.0 e selecionar exclusivamente esta change em `.release.json`, preservando archivedChanges anteriores. Rodar instalação/checks de aplicação/release/OpenSpec/navegador. Abrir/atualizar PR compatível imediatamente após validação local, associar formalmente à #18 e usar `Closes #18` somente no PR de implementação para fechamento no merge do titular. Entregar execução local Node 22, `npm ci`, `npm run dev -- --host 127.0.0.1` e URL `http://127.0.0.1:5173/#/time-tracker/entries`, roteiro AC-01–13 e limitações.
5. **Revisão e produção:** acompanhar Dev no SHA atual; cada fix de aplicação relatado no ciclo incrementa patch em pacote/lockfile/alvo no mesmo PR, sem nova decisão de versão. Titular faz merge; Prod valida o SHA final, cria tag imutável `v<versão>` e publica o mesmo artefato no Pages, sem commits de versão em main. Conferir tag/SHA, version.json e URL real; registrar testes reais e homologação separadamente.
6. **Recuperação/rollback:** não mover tags, apagar banco/fila ou substituir documento por backup antigo. Preferir fix em dev com nova patch se houver dados de execução já gravados; preservar recovery e conferir integridade antes de retomar envios. Reexecutar produção somente para o SHA/versão identificados conforme workflow. Não fazer downgrade automático do storage ou cliente que possa perder regras/dados.

## Decisões e dependências do titular

- **Resolvidas:** alvo 1.5.0 na #18; critério de associação D4 confirmado nesta sessão. Não resta decisão funcional material para completar este planejamento.
- **Gate de implementação:** homologação explícita da 1.4.1 e pedido posterior para aplicar. Merge/CI/arquivo anterior não substituem esses atos.
- **Status real:** GET da issue mostrou status nativo Backlog, id 2, em 29/12/2026. Isso foi apenas leitura. O conector `update_issue` não expõe status e não há operações Projects, gh ou autenticação de escrita desse campo disponível; item/campo/opções do Project MyHub não foram lidos nem alterados. Transições de início/revisão seguem pendentes de ferramenta/autenticação apropriada ou ação do titular e nova leitura. Não marcar Done pelo término do plano.
- **Metadado de versão:** campo estruturado Target Version da #18 mostra 1.0.0, divergente do corpo aprovado 1.5.0. Usar 1.5.0 no plano; correção do campo permanece pendente pelo mesmo limite de ferramentas. Não alterar a decisão de produto para corresponder ao metadado desatualizado.
- **Homologação da futura entrega:** reservar computador e celular com mesma conta/Drive para alternância sequencial de entrada aberta, refresh/reconexão, correção e exclusão; verificar leitor de tela/cotas quando disponíveis. Sem relato real, registrar pendência em vez de aprovação.

## Verification Strategy

O [tasks.md](tasks.md) mapeia cada AC da #18 a requisitos, tarefas e evidências. Durante este planejamento executar somente OpenSpec estrito, validação documental, coerência de release já selecionada, links e diff/classificação; não instalar dependências ou rodar checks da aplicação. Antes de entregar o PR, garantir que todos os artefatos existem e que cada delta MODIFIED preserva cenários anteriores.

Na implementação, usar unitários para invariantes/associação/DST/interseção, integração para serviço/commit/codec/IndexedDB/Drive/recovery e Playwright desktop/mobile para fluxos e regressões. Dados sintéticos apenas em fixtures, sem registros demonstrativos na produção. Resultado em transporte controlado não comprova cotas nem uso real entre dispositivos físicos. Registrar SHA completo, execução, resultado, limitações e decisão do titular em `docs/releases/1.5.0.md` na entrega da aplicação, sem escrever agora um relatório que sugira implementação.

Reasoning recomendado para aplicar: **High (alto)**, por envolver precisão temporal/fusos, associação a referências históricas, revisão transacional e reconciliação/exclusão entre cópias sem perda silenciosa.

## Autorização de aplicação — 29/12/2026

O titular confirmou nesta sessão: “Sim, confirmo pode seguir”, em resposta explícita sobre os testes em produção e homologação funcional da 1.4.1. O pedido anterior de aplicação e esse aceite satisfazem a tarefa 1.1. A entrega 1.5.0 ainda requer seus próprios checks, teste e homologação; nenhuma verificação manual desta nova entrega é presumida. Status permanece sem ferramenta de alteração, com tarefa 1.2 pendente.

## Revisão solicitada — 1.5.1

O titular solicitou que execução substitua visualmente sua previsão e relatou tremor ao rolar. Correções pertencem ao mesmo PR #32, com patch autorizado por AGENTS.md. A previsão continua persistida e consultável em Planejamentos; não há nova feature ou migração. A rolagem é investigada por eventos nativos e instrumentação de escritas em scrollTop, sem presumir que testes anteriores já cobriam o problema.
