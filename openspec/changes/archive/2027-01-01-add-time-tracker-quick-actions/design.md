# Design — Quick Actions 1.6.1

## Context

Ver [proposal](proposal.md) para motivação, escopo aprovado e gates. Fontes funcionais: issue [#19](https://github.com/jcntck/jcntck.github.io/issues/19), sem comentários na consulta de 31/12/2026; [produto](../../../../docs/product/time-tracker/README.md), [BRs](../../../../docs/product/time-tracker/business-rules.md), [modelo](../../../../docs/product/time-tracker/domain-model.md) e [UF-04/05](../../../../docs/product/time-tracker/user-flows.md). Issues #13/#15/#16/#17/#18 e seus comentários foram consultados; o registro final da #18 mantém homologação funcional pendente. A branch `dev` foi alinhada por fast-forward ao merge documental #33 em `1af9b57`, preservando alterações locais de terceiros.

### Estado observado no código e nas specs

| Área inspecionada | Comportamento existente e consequência para o plano |
| --- | --- |
| `TimeTrackerPage.tsx` | Contêiner privado com seis rotas e ciclo de ativação do controller. Local apropriado para painel único compartilhado. Calendário continua entrada padrão. |
| `ExecutionSummary.tsx`, `EntryEditor.tsx`, `EntriesPage.tsx`, `CalendarPage.tsx` | Resumo atual em Calendário/Apontamentos e formulários com revisão, horários, vínculo e foco. Finalizar hoje abre formulário; ação rápida será caminho adicional direto. Manter correção detalhada e eliminar resumo atual duplicado nessas páginas ao compor painel. |
| `application/tracking.ts` | `TrackingService.prepare` prepara um registro, captura stamp injetável e valida a base completa; `execute` confirma uma mutação e impede check-in com aberto. Reutilizar preparação sequencial em memória, sem chamar dois `execute`. |
| `domain/tracking.ts` | `activeEntry`, `occurrenceCandidates`, `associate`, `associationKey`, transições e interseção temporal já existem. Associação automática usa blocos contendo o instante e Daily Tasks da data no fuso da ocorrência. |
| `application/activities.ts`, `domain/activities.ts` | Cadastro é feito por `ActivityService.execute`, ainda sem preparação pública sem escrita. Extrair preparação compartilhada para cadastro composto, conservando validações cadastrais e modalidade imutável. |
| `calendar/model.ts`, `calendar/entries.ts` | Projeção finita, próxima ocorrência com horizonte de 366 dias e referências executadas completas. Reutilizar domínio de planejamento, sem importar layout de calendário no domínio de ações rápidas; extrair seletor neutro se necessário. |
| `TimeTrackerController.commit`, `application/ports.ts` | Commit recebe `Mutation[]`, compara documento/registros revisados, usa revisão otimista e adiciona uma `Operation`. Transições são validadas na ordem das mutações e o estado final inteiro é validado. Metadados de sync isolados não invalidam base equivalente. |
| `adapters/indexeddb.ts` | `replace` transaciona accounts, records, outbox, attempts, conflicts e recovery, com compare-and-swap da revisão local. Abort rejeita sem publicar estado parcial; notificação entre abas existe. Não é necessário criar outro banco. |
| `domain/model.ts`, `document.ts`, `adapters/codec.ts`, `Hub` | Envelope schemaVersion 1, payloadVersion 1, validadores de tipos conhecidos injetados em Repository/codec/controller. Tipo desconhecido bloqueia escrita; compor validadores das preferências em todos os caminhos, inclusive fixtures. |
| Sincronizador e testes | Reconciliação por registro/base/revisão, recibos de transições, fila durável, conflitos e recuperação já existem. `application/tracking.test.ts` cobre CAS, abort, troca de identidade e resposta perdida; browser fixtures permitem relógio controlado e falha local. Estender para operação composta e preferências. |

As specs vigentes `time-tracker`, `time-tracker-activities`, `time-tracker-scheduling`, `time-tracker-calendar`, `time-tracker-tracking` e `time-tracker-storage` foram lidas com cenários. O bloqueio de outro check-in é explicitamente do fluxo padrão #18/BR-080; a nova troca confirmada não altera esse comando. O delta de `time-tracker` copia integralmente o requisito de capacidades e seus nove cenários históricos, acrescentando dois. A nova capacidade tem [spec própria](specs/time-tracker-quick-actions/spec.md); Storage já cobre operação composta, sem necessidade de duplicá-lo.

## Goals / Non-Goals

**Goals:** compor atalhos com as mesmas regras cadastrais, temporais e de persistência; manter seleção contextual determinística; tornar troca indivisível no dispositivo e configuração recuperável entre dispositivos sequenciais; prover fluxo responsivo e acessível sem nova infraestrutura.

**Non-Goals:** alterar exclusividade global offline, transformar Drive em banco transacional, trocar o contrato de sync, persistir sugestões derivadas, resolver conflitos por frequência/LWW, integrar shell ou antecipar analytics/alertas/replanejamento.

## Decisions

### D1 — Painel único e desenho de interação

Compor `QuickActionsPanel` no contêiner do Time Tracker: na seção Calendário, depois do conteúdo do calendário, conforme revisão do titular em 1.6.1; nas outras seções, após o submenu e antes da rota. A ordem visual e a ordem de navegação pelo DOM devem coincidir. Ele compartilha snapshot e relógio de execução, com identidade de componente vinculada à conta para limpar rascunhos e confirmações. Não introduzir nova rota obrigatória, barra global ou navegação externa. Manter os formulários detalhados das páginas e mover o resumo atual para esse painel, preservando acesso a Corrigir início e Ver apontamentos; impedir duas regiões conflitantes de execução atual.

Desenho original usando tokens/estilos existentes: faixa de execução atual com nome, início/duração e botão Finalizar; área Contexto com grupos Agora, Próxima e Tarefas de hoje; área Favoritas com ordem manual e Gerenciar; ações Escolher atividade e Nova atividade. No desktop, contexto e favoritas em duas colunas sob a execução; no celular, fluxo vertical de uma coluna, sem overlay fixo sobre a grade. Grupos longos são recolhíveis e paginados em vinte itens, sem limite de favoritos; execução e acesso às ações principais ficam visíveis quando recolhidos. Não persistir abrir/recolher ou ticks do relógio. Nenhuma animação ou reposicionamento automático deve disputar a rolagem corrigida em 1.5.1.

Cada ação tem nome de atividade, categoria e origem legíveis; badge Em execução identifica seleção sem efeito. Listas atuais podem mostrar conflitos planejados sem impedir ação. Gerenciamento de favoritas oferece busca entre atividades Active, remover e mover para cima/baixo com rótulos de destino e movimento entre páginas. Drag é opcional, nunca obrigatório. A mudança de ordem é uma intenção explícita por clique; não gravar uma sequência por movimento do ponteiro. Controles de toque têm alvo de pelo menos 44 × 44 CSS px, texto quebra sem alargar a página. Temas, zoom e teclado são cobertos nas verificações.

Alternativas: painel global do shell violaria BR-063; página separada exigiria navegação em toda execução; repetir painel por rota duplicaria lógica e identidade de rascunhos.

### D2 — Seleção contextual determinística, somente leitura

Criar seletor puro sobre records + agora UTC + fuso de exibição + CivilTime, sem React/Drive/IndexedDB. Ordem dos grupos: execução atual, previstos agora, próxima previsão e tarefas de hoje. Dentro de grupos, ordenar por início/data, nome normalizado e referência completa como desempate. Deduplicar a mesma ocorrência por chave completa; atividade pode existir em contexto e favoritas com papéis distintos, sem fabricar dois registros de cadastro.

| Grupo | Regra de seleção |
| --- | --- |
| Em execução | Único `time-entry` aberto, mesmo iniciado em outro dia e fora do período da página. Selecioná-lo não encerra nem cria entrada. |
| Agora | Todos os Time Blocks elegíveis com início ≤ agora < fim, sem cancelamento/issue e sem apontamento vinculado à mesma referência completa; preservar empates/sobreposições para escolha explícita. |
| Próxima | Menor início > agora entre Time Blocks elegíveis ainda sem apontamento vinculado, incluindo empates; projetar em janelas finitas até 366 dias, como o helper vigente. Exibir o limite quando nada for encontrado. Não fazer busca infinita nem guardar instâncias. |
| Tarefas de hoje | Projetar Daily Tasks de cada planejamento na data `dateAt(agora, fuso da ocorrência)`, considerando fusos de segmentos/exceções, remarcações e cancelamentos. Exibir data e fuso, sem converter tarefa em meia-noite UTC. Filtrar atividades inelegíveis e tarefas atendidas pela regra D3. |

Para blocos, utilizar instantes absolutos e limites civis resolvidos por CivilTime, incluindo interseção de bloco iniciado ontem. Não usar o período navegável do calendário como hoje. Para Daily Tasks, enumerar fusos dos segmentos/exceções aplicáveis antes de projetar a data, evitando perder remarcação para outro fuso. A próxima previsão usa horizonte anunciado a partir de hoje no fuso de exibição; rótulo preserva o fuso da origem.

Recalcular em mudança real de registros, fuso, fronteira relevante, meia-noite ou retorno à aba; cachear projeções por documento/registros/fuso. Ticks podem atualizar a duração, mas não expandir novamente 366 dias por segundo, gravar dados ou fazer polling remoto. Reutilizar/extrair lógica neutra de projeção; não acoplar domínio ao diretório de componentes de calendário.

Alternativas: primeira previsão arbitrária ocultaria conflitos; materializar sugestões criaria escritas sem fatos; buscar por frequência contrariaria favoritas manuais do MVP.

### D3 — Definição técnica de Daily Task já atendida

BR-085 descreve tarefa executada, sem estabelecer marcador persistido. A seleção considera atendida quando há apontamento não excluído com referência completa da ocorrência, independentemente de onde foi executado, **ou** execução da mesma atividade no dia civil da tarefa no seu fuso: check-in dentro do dia ou interseção positiva de intervalo fechado/aberto até agora. Check-in aberto retira a tarefa imediatamente; execução iniciada ontem também a retira quando há duração positiva hoje. Um aberto com início futuro por relógio incompatível não fabrica evidência de hoje.

Execução espontânea da atividade nesse dia atende a sugestão por atividade, inclusive duas séries da mesma atividade no mesmo dia/fuso; não inventa `occurrenceRef` nem dois fatos. Em fusos diferentes, verificar cada dia pelos seus limites reais, sem somar 24h fixas. Referências explícitas atendem somente a ocorrência correspondente fora do dia. Exclusão/correção recalcula a evidência; reativação não apaga fatos. Calendário/favoritas não usam esse filtro para impedir nova execução nem para reduzir candidatas de associação.

Alternativas: somente `occurrenceRef` continuaria sugerindo tarefa executada espontaneamente; somente checkout exibiria a atividade em execução como ainda pendente; marcador de conclusão duplicaria fatos e exigiria desfazer sincronizado.

### D4 — Preferências como configuração versionada no documento próprio

Novo tipo de registro `quick-action-preferences`, payloadVersion 1, com identidade única reservada `00000000-0000-4000-8000-000000000019` por documento e payload `{ activityIds: string[] }`. Ordem do array é a ordem manual; UUIDs únicos, referências a atividades conhecidas (incluindo tombstones) e identidade singleton são validados. Ausência equivale a lista vazia sem migração ou escrita; remover a última favorita salva array vazio no mesmo registro, sem excluir o singleton. Não copiar nome, categoria, horários, tokens ou contagem de uso.

Favoritas são referências de conveniência: Completed e tombstone continuam configurados na sua posição, aparecem como indisponíveis/removíveis somente no gerenciamento e não oferecem ação; reativação restaura a elegibilidade na posição antiga. Não acrescentar favoritas aos vínculos protegidos de exclusão cadastral: tombstone retém identidade e satisfaz referência; histórico e planejamento continuam protegidos pelas regras atuais. Referência a atividade ausente sem tombstone é documento inválido, preservado para recuperação, sem descarte automático. Validar adição como Active no comando local; validar formato de leitura permitindo Completed/excluída conhecida. Usar validador de conjunto também nos documentos recebidos, sem depender apenas da interface.

Serviço de favoritas normaliza e compara a lista; adicionar já favorita, remover ausente ou reordenar para mesma posição não chama commit. Alteração efetiva gera uma mutação do singleton usando base esperada; persistência, fila, sync, recibos e isolamento são os existentes. Atualizar composição de regras em `Hub`, Repository, codec e fixtures a partir da mesma fábrica. Envelope permanece schemaVersion 1 e banco IndexedDB versão 1: cabe no mapa de registros existente.

Mescla por identidade faz alterações de favoritas e apontamentos independentes coexistirem. Edição concorrente da lista inteira exige escolha local/remota completa, sem mesclar posição por posição nem LWW. Adaptar `ConflictPanel` para mostrar listas com nomes, categoria, ordem e indisponibilidade; preferências vazias representam remoção de todas. Conflitos estruturais/documento continuam recuperáveis pelo fluxo existente e não serão convertidos em escolha enganosa de um registro. Não prometer transação distribuída da troca ou recuperação automática de conflito de negócio.

Alternativas: localStorage perderia sync por conta; campo extra no envelope contornaria operações/recibos por registro; registro por favorita exigiria protocolo novo de ordenação e desempate. Singleton favorece uso pessoal sequencial, aceitando conflito conservador de lista completa. Há custo linear por edição/listagem: paginação limita DOM, não a quantidade persistida.

### D5 — Comandos diretos e confirmação de troca

`QuickActionsService` recebe controller, serviços/preparadores compartilhados, CivilTime, gerador de IDs e relógio injetados. Com base inicializada, nenhuma execução e vínculo inequívoco, Iniciar reutiliza Tracking com agora; Finalizar reutiliza stop com agora e não abre formulário detalhado. Se a própria atividade está aberta, retornar sem efeito **antes** de gerar mutação/operação. Tratar busy local, duplo clique, repetição de callback e erro com releitura de estado; não transformar clique repetido em nova intenção.

Ao selecionar destino diferente com execução aberta: (1) resolver/revisar destino e possível vínculo e mostrar origem/destino; (2) botão Continuar troca abre segunda confirmação com texto de efeito e botão Confirmar troca. Somente esse segundo botão grava. Escolha de vínculo, formulário de atividade nova e clique de seleção não contam como confirmação. Cancelar/Escape em ambas limpa a intenção sem escrita. Sem atividade ativa há somente confirmação natural do cadastro novo ou escolha necessária de associação, sem adicionar duas confirmações a início/fim diretos.

Antes da confirmação final, congelar baseline de documentId/records, origem/revisão, destino e associação revisada; não usar revisão de metadados remotos como sinal único de mudança. No handler final, capturar **uma única vez** o instante `t` do relógio injetado. Resolver novamente associação para `t` e comparar a referência revisada. Se mudou (limite de bloco/dia, ambiguidade nova), voltar à revisão sem escrever; exigir duas confirmações novas se ainda for troca. Referência contextual explícita válida é mantida mesmo antes do horário previsto, como #18. A lista visual não é base autoritativa para a associação.

Diálogos seguem padrão nativo existente com nome acessível, foco inicial na revisão/Cancelar, Tab contido, Escape e retorno. Confirmação final não deve ser acionada por submissão incidental de campo. Erros usam alert; sucesso local usa status e mantém mensagem remota distinta. Se botão de tarefa desapareceu após início, levar foco ao resumo estável; duração não fica em live region de atualização contínua.

### D6 — Construção e commit integral da troca

Fluxo proposto, tudo em memória até commit:

1. Reler estado e conferir identidade/documento/registros revisados. Se destino já é a atividade ativa em uma seleção nova, retornar sem efeito; se uma intenção revisada ficou obsoleta, rejeitar para revisão.
2. Preparar checkout da origem com `endedAt = t`, usando `TrackingService.prepare` e a mesma precisão de `t`; o validador exige fim > início e não futuro. Copiar o registro anterior preservando início, identidade, vínculo e campos de extensão.
3. Montar mapa provisório com origem fechada. Preparar atividade nova, quando houver, sem salvar; em seguida preparar check-in do destino com `startedAt = t` nesse mapa. Isso permite reusar a regra que proíbe start quando há aberto.
4. Validar transições e estado final, incluindo associação, Active, unicidade, intervalos adjacentes, referências e histórico inteiro, mesmo fora da janela visível.
5. Chamar `controller.commit` **uma vez** com a base revisada e mutações na ordem checkout → atividade nova opcional → check-in. Uma `Operation` inclui todas. A ordem acompanha validação sequencial atual do controller; nunca usar checkout e start como dois commits nem compensar falha com novo check-in da origem.
6. Publicar UI somente depois de `repository.replace` terminar. CAS rejeita registro obsoleto; retries internos só podem conservar baseline e `t`, nunca reaplicar intenção sobre mudança real ou recapturar relógio sem revisão. Abort conserva registros, fila e execução anterior.

```mermaid
sequenceDiagram
    actor U as Usuário
    participant Q as Quick Actions
    participant C as Controller
    participant R as Repository
    U->>Q: Seleciona outra atividade
    Q-->>U: Revisão da troca
    U->>Q: Continuar troca
    Q-->>U: Segunda confirmação
    U->>Q: Confirmar troca
    Q->>Q: Captura t e valida plano completo
    Q->>C: Commit único com base e mutações ordenadas
    C->>R: Replace com revisão esperada e outbox
    alt Persistência local integral
        R-->>C: Estado durável
        C-->>Q: Salvo localmente e pendente
        Q-->>U: Nova execução ativa e estado remoto real
    else Validação ou transação falha
        R-->>C: Abort ou conflito
        C-->>Q: Falha sem alteração parcial
        Q-->>U: Origem continua ativa
    end
```

A unidade de negócio local não implica unidade distribuída no Drive. O sincronizador mantém a operação com todas as transições, exige seus recibos no reconhecimento e bloqueia união inválida. Resposta perdida depois de envio deve ser conferida antes de repetir; nunca reenviar intenção pelo botão de negócio para corrigir falha de sync. Conflito remoto posterior preserva as cópias e pendências conforme #15. Testar reconhecimento incompleto de recibo e edição posterior ao lote para não descartar metade da operação.

### D7 — Cadastro espontâneo mínimo composto

Escolher atividade existente usa seletor pesquisável de Active e identidade estável. Nova atividade pede nome, categoria existente, Duration/Frequency e modalidade inicial Daily Task; o critério exige escolha explícita, sem inferir pelo nome. Time Block revela Fixed/Flexible obrigatórios antes da confirmação, sem preencher horário/recorrência. Categoria ausente orienta Catálogo/Categorias; planejamento necessário oferece caminho normal de cadastro/Planejamentos antes de iniciar. Não inserir categoria fictícia, categoria inline ou planejamento implícito.

Extrair de `ActivityService` preparação sem persistência compartilhada entre cadastro CRUD e serviço composto; não duplicar regras e não ampliar o formulário CRUD por motivo incidental. Preparar registro Active, nome normalizado, unicidade, categoria/flexibilidade e identidade nova. Para iniciar sem ativo: atividade nova → check-in no mesmo commit. Para trocar: sequência D6 e duas confirmações após revisar os campos. Cancelamento/falha não deixa atividade avulsa criada por acidente. Modalidade torna-se imutável após o commit, conforme contratos existentes.

### D8 — Verificações e entrega

A matriz de [tasks](tasks.md) liga AC-01–12 a código/verificação/evidência. Usar testes puros com relógio/CivilTime controlados para seleção, teste de serviço/controller/IndexedDB para atomicidade e Playwright com fixtures existentes para interação. Injetar abort ao gravar segundo registro **e** outbox; comparar estado durável completo e recarregar outro Repository. Testar duas abas com mesma baseline, troca de conta durante await, resposta remota perdida, recibo incompleto, concorrência de ordem, favoritas com mais de vinte itens e cliente 1.5.1 bloqueando o novo tipo sem descartar documento.

Em aplicação futura, rodar checks do projeto justificados por código: instalação via lockfile, lint, tipos, testes de aplicação/scripts, build/release e browser. Preservar regressão do fluxo padrão #18 (outro check-in bloqueado), calendário factual/rolagem, cadastro, Mangás e autorização. Acessibilidade inclui teclado, foco, temas, mobile e leitor de tela com resultado real separado de automação. Drive entre dispositivos físicos, cotas efetivas e homologação dependem do titular; não marcar como aprovados por fixtures.

Para esta entrega de planejamento: apenas OpenSpec estrito, coerência da release atual, check documental, links relativos e diff. Não instalar dependências nem executar lint/tipos/testes/build/Playwright. PR `dev` → `main` com referência sem encerramento; não alterar `docs/release.json` nem pedir tag documental própria. No início da consulta nenhum PR compatível estava aberto; #33 já integrado foi incorporado por fast-forward.

## Risks / Trade-offs

- [Homologação da #18 ausente] → implementação bloqueada até decisão explícita do titular; arquivamento/Done/CI não substituem aceite funcional.
- [Preparação/validação sequencial pode rejeitar composição se a ordem estiver errada] → checkout antes do check-in; cadastro preparado antes de uso; testes de estado completo e abort em cada ponto.
- [Fronteira de bloco/dia e relógio atrasado] → snapshot revisado, comparação de vínculo em `t`, rejeição de intervalo não positivo e instrução de correção explícita; sem ajustar relógio ou gerar fato artificial.
- [Abas e sync mudam baseline] → comparação transacional de documento/registros, CAS e identidade/generation; metadados sem alteração factual não forçam revisão falsa.
- [Lista singleton aumenta conflito de favoritas] → escolha explícita da configuração completa; sem merges de posições ou nomes por data. Aceitável ao uso pessoal sequencial; não prometer edição simultânea transparente.
- [Cliente antigo não entende preferências] → bloquear escrita preservando cópias, comunicar atualização e testar compatibilidade; não converter documento reduzido para satisfazer versão anterior.
- [Sem limite de favoritas ou recorrência aberta] → paginação, projeção finita/cache e ensaio com lista extensa; limitações de browser/cota tratadas como erro, sem inventar teto funcional.
- [Filtragem de tarefa por atividade atende múltiplas séries] → regra D3 explícita/testável; não confundir sugestão atendida com vínculo factual nem relatório de cumprimento.
- [Atomicidade local interpretada como global] → status distinto e recuperação de Storage, sem prometer locking offline ou transação no Drive.
- [Painel altera altura/rolagem ou foco] → DOM estável, sem barra sobreposta, teste da grade durante ticks/sync, destino de foco quando item desaparece e leitor de tela sem anúncios contínuos.
- [Falta de escrita do Status nativo] → leitura pública em 31/12 confirma `Backlog`, id `IS_kgAC`, `projectItems` vazio. Conector não expõe mutação nem opções de Status; atualização para andamento/revisão fica pendente por ferramenta adequada/titular, sem inventar nome de opção ou usar comentário como substituto.

## Migration Plan

Esta proposta não executa migração nem muda versão. Na aplicação autorizada, compor o novo tipo/validadores antes de oferecer edição; ausência do singleton é vazia e não exige escrita de abertura. Preservar schemaVersion 1/payloadVersion 1/banco 1 e todos os campos desconhecidos compatíveis. Não reescrever históricos, recibos, IDs, modal ou planejamento. Testar leitura de documentos 1.5.1 sem preferências e cópias com preferências nas três camadas.

Na entrega de aplicação em `dev`, alinhar `package.json`, as versões correspondentes de `package-lock.json`, alvo da proposal e `.release.json` exclusivamente a esta change, com o alvo atual 1.6.1. Após verificações locais, abrir/reutilizar PR compatível e liberar teste imediatamente. Configurar vínculo formal com #19 e `Closes #19`, explicitando encerramento no merge pelo titular. Manter revisão/teste/homologação separados. Fix de aplicação após entrega usa próximo patch, mantendo alvo/pacote/lockfile sincronizados no mesmo PR. Não agrupar #20.

CI Dev no head completo apenas valida; titular faz merge. Prod valida commit final, gera artefato, cria tag final `v<versão>` e publica no Pages no mesmo workflow, sem commit de versão em main. Conferir execução, tag/SHA, `version.json`, URL real, smoke e aceite funcional. Não mover tags. Registrar relatório de release e limitações; sincronizar/arquivar somente quando solicitado e com evidências aplicáveis.

Rollback de código para 1.5.1 não é migração reversa de preferências: o cliente antigo deve impedir gravação desse tipo. Preservar cópias e orientar atualizar/recovery, jamais apagar preferências para permitir downgrade. Recuperação operacional usa o workflow existente para uma versão identificada, sem mover tag; correção de código segue novo patch pela governança. Não prometer acesso de escrita retrocompatível a um tipo desconhecido.

## Open Questions

Nenhuma decisão funcional ou técnica material foi adiada para implementação. Exigem ação explícita do titular: homologação da #18, revisão desta proposta e novo pedido de implementação; após a entrega, testes físicos/Drive, leitor de tela/cotas e homologação 1.6.x. A atualização de Status requer acesso de escrita ainda indisponível. Essas pendências são gates/evidências de entrega, não lacunas de design nem autorização presumida de execução.

## Registro da aplicação — 31/12/2026

O titular confirmou teste em produção/homologação da #18 e autorizou iniciar esta change após a revisão do planejamento. Gate inicial satisfeito, conforme [relatório 1.6.0](../../../../docs/releases/1.6.0.md) e registro de aceite no relatório/issue anterior. A entrega usa o PR #34 compatível, exclusivamente para a aplicação 1.6.0; a atualização documental do aceite 1.5.1 não agrupa outra versão de produto. As descrições de bloqueio anteriores são o estado da descoberta, não pendência atual de homologação da #18.

Implementação segue D1–D8: tipo versionado e composições de validadores, seleção pura cacheada, preparação cadastral compartilhada, commit composto com instante capturado antes de awaits, painel e diálogos acessíveis. A fábrica de regras `quickActionRules` estende Tracking sem alterar o comportamento do check-in padrão. Para esvaziar favoritas em resolução, preservar o singleton e gravar array vazio. Testes e resultados reais ficam no relatório, sem converter simulação em homologação física. Nenhuma operação paga, tag manual, merge ou arquivamento de Quick Actions é autorizado por esse registro.


## Revisão de apresentação — 1.6.1

O titular validou o funcionamento de Quick Actions e solicitou o painel abaixo do calendário. A montagem segue a rota ativa: Calendário apresenta seu conteúdo antes do painel; outras seções preservam a posição anterior. A ordem de DOM/teclado acompanha a visual, sem CSS order ou painel duplicado. Atualizar o delta de Calendar preservando seus cenários de execução fora do período. O patch não grava dados de negócio por navegação nem cria replanejamento automático.

A observação do almoço foi confrontada com BR-014/017 e com a seção pós-MVP: conflitos continuam manuais, enquanto a futura resolução assistida exige escolhas/confirmação. A omissão de início/fim no texto do bloco realizado foi confirmada como apresentação; os valores já existem nos rótulos/detalhes. A inclusão dessa correção no patch foi perguntada ao titular e não é presumida. Evidências e estado da revisão em [1.6.1](../../../../docs/releases/1.6.1.md).
