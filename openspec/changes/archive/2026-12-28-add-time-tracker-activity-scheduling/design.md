# Design — Activity Scheduling

## Context

Motivação e versão: [proposal.md](proposal.md), issue [#16](https://github.com/jcntck/jcntck.github.io/issues/16), alvo `1.3.0`. Fontes funcionais: [visão](../../../../docs/product/time-tracker/README.md), [regras](../../../../docs/product/time-tracker/business-rules.md), [modelo](../../../../docs/product/time-tracker/domain-model.md) e [fluxos](../../../../docs/product/time-tracker/user-flows.md).

Estado observado em dev, commit `fe0140a`: aplicação 1.2.2, nenhuma change ativa antes deste planejamento. `docs/releases/1.2.2.md` registra publicação, SHA/tag e aceite geral de fechamento da #13, distinguindo-o de testes manuais detalhados de Drive/login. Não declarar testes reais adicionais como executados.

- `domain/model.ts` aceita `category`, `activity` e `time-entry` com `payloadVersion: 1`; tipos novos e `occurrenceRef` ainda são rejeitados. Documento JSON usa `schemaVersion: 1`, registros por identidade/revisão e receipts.
- `application/controller.ts` já confirma múltiplas mutações, dados e outbox integralmente; compara documento/registros do formulário, tolerando avanço apenas de metadados. Reconciliação valida o documento integral e conserva conflitos/cópias de recuperação.
- `domain/activities.ts` contém as políticas de dependências, mas `ActivityService` ainda chama os bloqueios sem resumo real de planejamentos. A alteração de flexibilidade também precisa ligar essa política ao caminho de edição e à validação transacional.
- `TimeTrackerPage.tsx` tem Atividades, Categorias e Sincronização em subrotas privadas; raiz continua encaminhando para Atividades. `hub.ts` compõe adapters e serviços. Há testes de arquitetura, Vitest e fixtures Playwright com IndexedDB.

## Goals / Non-Goals

**Goals:** contrato temporal reutilizável e testável sem navegador; histórico reconstruível; unidade de gravação compatível com a mescla existente; consulta limitada e gerenciamento acessível antes do calendário.

**Non-Goals:** alterar a infraestrutura #15, autenticação ou documento de Mangás; criar um framework genérico de recorrência; implementar telas de #17–#20, associação automática de check-in, relatórios, notificações, replanejamento em cascata ou Google Calendar. Nenhuma mudança de aplicação faz parte deste pedido de planejamento.

## Decisions

### 1. Um agregado versionado por planejamento

Acrescentar `kind: schedule`, `payloadVersion: 1`, mantendo documento/banco atuais. O payload conterá `activityId`, `createdAt` UTC e uma sequência não vazia de snapshots. Cada snapshot terá UUID próprio, referência ao anterior, `recordedAt` UTC e o estado completo de segmentos e exceções daquela configuração. A ordem lógica é a cadeia de snapshots, nunca a comparação de relógios entre dispositivos. Um snapshot confirmado é imutável; um comando acrescenta outro snapshot e uma nova revisão do registro.

| Informação do snapshot | Conteúdo e invariantes |
| --- | --- |
| Segmentos | ID próprio da configuração, definição imutável da regra, intervalo de aplicabilidade UTC `[from, until)` com fim opcional. Segmentos aplicáveis de uma mesma série não se sobrepõem. |
| Definição da regra | `once`, `daily`, `weekly`, `fortnightly` ou `monthly`; data inicial, final civil inclusiva opcional, fuso IANA e calendário ISO. Dias ISO 1–7 para semanal/quinzenal; dia 1–31 para mensal. Time Block possui início/fim `HH:mm`; Daily Task não possui esses campos. |
| Eventual | Data civil e fuso, mais instantes UTC resolvidos na confirmação para Time Block. Daily Task conserva data/fuso sem duração ou execução à meia-noite. |
| Exceções | Chave da ocorrência de origem, ação cancelada/remarcada, valores originais e substitutos civis, fuso e instantes UTC quando houver intervalo. Uma exceção vigente por chave; snapshots anteriores preservam mudanças anteriores. |
| Reservas de datas | Datas nominais ocupadas por exceções ou referências preservadas após substituir um segmento; impedem gerar uma segunda ocorrência substituta para o mesmo slot lógico. |

Não copiar nome/categoria/critério/flexibilidade como fonte de verdade no planejamento. Consultar atividade pelo ID; modalidade é imutável e flexibilidade passa a ser protegida por qualquer configuração histórica. Campos desconhecidos compatíveis continuam preservados conforme o codec atual.

Snapshots armazenam apenas configurações e fatos explícitos, não listas de ocorrências projetadas. O custo cresce por edição, não por dia de uma série aberta. Não compactar histórico nesta entrega. A unidade única torna criação de exceção e alteração de regra indivisíveis e permite reutilizar a mescla por registro. Duas edições concorrentes do mesmo planejamento, mesmo em datas distintas, exigirão resolução explícita; planejamentos independentes continuam mescláveis.

Preservar o limite de upload de **4 MiB UTF-8** já documentado em `docs/time-tracker-storage-contract.md`. Medir o efeito de snapshots no documento e testar a falha por limite com dados locais/outbox preservados; não aumentar a cota técnica, truncar histórico ou remover recibos para acomodar a feature.

Alternativa: registros independentes de versão e exceção diminuiriam conflitos entre datas, mas exigiriam novas políticas de mescla entre segmentos, cortes e exceções. O agregado reduz esse risco na infraestrutura atual. Uma tabela por ocorrência futura viola a projeção dinâmica aprovada.

### 2. Identidade de ocorrência e contrato de consulta

Identidade lógica: `{ scheduleId, ruleId, nominalDate }`, onde `nominalDate` é a data produzida pela regra original antes da exceção. Cada regra produz no máximo um slot por data. Remarcar para outra data ou outro mês mantém essa chave; não usar início UTC, nome da atividade ou índice da listagem como identidade. A referência pode ser transportada como objeto em `time-entry.occurrenceRef`; UUID continua sendo o ID do registro de execução.

Definição de `ruleId` não muda em ajustes individuais nem em mudanças de seus limites de aplicabilidade; mudar o padrão, horário ou fuso de série cria novo `ruleId`. O resolver pesquisa a definição e o slot nos snapshots preservados. Oferecer resolução atual e resolução por ID de snapshot; retornar a configuração e o estado vigente/histórico, inclusive cancelado ou substituído. Referência anterior nunca aponta para outro slot por coincidência de data. Definições imutáveis com o mesmo ID devem ser idênticas em todos os snapshots.

Contrato de leitura para #17–#20: janela UTC finita `[from, until)`, fuso de apresentação, filtros de atividade/categoria e modo vigente/histórico. Resultado contém chave, atividade, snapshot/regra de origem, data nominal, data/fuso efetivos, estado, horários/UTC quando Time Block e avisos temporais/sobreposição. Daily Task é selecionada por datas no fuso da regra e continua sem intervalo de duração. Limites civis da janela são convertidos para cada fuso; documentar essa distinção para o calendário futuro.

Para Time Block, incluir se `start < until && end > from`. Gerar também a data civil anterior ao início da janela para cobrir overnight; não presumir que um dia equivale a 86.400.000 ms. Examinar separadamente todas as exceções persistidas cujos destinos intersectam a janela, mesmo com data original externa, e remover o slot original antes de unir/deduplicar por chave. Canceladas são omitidas da previsão vigente e aparecem no modo histórico. Paginação ocorre depois de filtros e ordenação.

Limitar cada chamada de projeção a no máximo 366 datas civis por fuso. Períodos maiores são compostos em janelas, sem truncamento silencioso. Navegar para um ano distante usa aritmética de calendário para saltar até a janela; não iterar desde a criação. Consultar e paginar não altera IndexedDB, outbox ou Drive.

### 3. Recorrência civil e conversão temporal

Usar um port `CivilTime` com datas/horas/zonas e resultados serializáveis: validar data/fuso, somar dias/meses, obter dia da semana/semana ISO, resolver horário civil em UTC e limites de dia. A implementação em `adapters/civil-time.ts` usará `@js-temporal/polyfill` com versão exata escolhida e fixada no lockfile ao implementar, importado explicitamente sem modificar globais. Compor o port em `hub.ts`; domínio e aplicação não importam adapter nem usam APIs de navegador. Aritmética de recorrência fica pura e recebe o port; preserva o teste de arquitetura existente.

Decisão apoiada na [documentação de fusos do Temporal](https://tc39.es/proposal-temporal/docs/timezone.html) e no [polyfill](https://github.com/js-temporal/temporal-polyfill), consultados no planejamento: a separação entre data/hora civil e instante permite explicitar ambiguidades. Não depender da disponibilidade de Temporal nativo nos dispositivos nem tentar resolver fusos só com `Date`. Não incluir biblioteca de calendário visual ou parser RRULE genérico.

| Padrão | Projeção |
| --- | --- |
| Eventual | Uma data civil específica; Time Block tem instantes absolutos preservados. |
| Diária | Cada data entre início e fim inclusivos. |
| Semanal | Dias ISO selecionados, ignorando datas anteriores à inicial. |
| Quinzenal | Segunda-feira da semana da data inicial é semana zero; diferença em semanas civis par e dia selecionado. Remarcação não muda a âncora. |
| Mensal | `min(diaConfigurado, últimoDiaDoMês)` em cada mês; nunca substituir o dia configurado pelo resultado ajustado. |

Validar datas gregorianas reais, horas 00:00–23:59, fuso IANA reconhecido ou UTC, dias distintos e não vazios quando necessários, data inicial obrigatória e final não anterior. Faixa de entrada civil: anos 0001–9999; rejeitar resultados fora da faixa e campos incompatíveis com o tipo. O formulário mantém a precisão de minuto, sem impor passos de 15 minutos que pertencem aos gestos da #17.

No Time Block, `end > start` usa mesma data; `end < start` soma um dia **civil**; igualdade rejeitada. Converter os dois limites para UTC e conferir positividade absoluta. Política de desambiguação `compatible`: horário repetido usa o primeiro instante e horário inexistente avança pelo salto do fuso. Mostrar o horário resolvido e o aviso de ajuste na prévia e nos detalhes. Se o par resultar em duração não positiva, a ocorrência retorna diagnóstico sem intervalo válido; a prévia impede confirmar esse caso e uma consulta futura pede correção individual, sem descartar a regra nem inventar duração. Testar New York em 14/03/2027 e 07/11/2027.

Fuso sugerido no cadastro vem do dispositivo, mas é exibido e confirmado; nos próximos acessos usa-se o fuso persistido. Uma edição explícita de fuso pertence à nova configuração, não altera as anteriores. Eventuais e remarcações de Time Block preservam UTC resolvido como fatos; projeções recorrentes usam as regras IANA disponíveis. Mudanças futuras da base de fusos podem mudar projeções virtuais; não se promete imutabilidade contra mudanças legais dessa base. Referências e fatos explícitos permanecem recuperáveis. Daily Task não recebe duração pela conversão de seus limites civis usados somente na seleção/ordenação.

### 4. Escopos, cortes e exceções preservadas

Cada confirmação recebe uma base esperada de documento/registros e captura `now` uma vez. A revisão mostra escopo, corte, fuso e exemplos antes/depois, além de exceções e vínculos preservados. Cancelar não cria IDs persistidos, operações ou alterações.

| Escopo | Efeito |
| --- | --- |
| Somente esta ocorrência | Acrescentar snapshot com exceção para a chave original. Time Block aceita novo dia/horas e Daily Task novo dia. Cancelamento registra estado; não usa tombstone do agregado. |
| Esta e futuras | Corte no início original da ocorrência selecionada, nunca antes do instante de confirmação. Fechar os segmentos afetados nesse corte e acrescentar nova configuração aplicável a partir dele; manter trechos anteriores. |
| Todas as planejadas aplicáveis | Corte no instante da confirmação. Substituir a faixa futura de todos os segmentos da mesma série, inclusive divisões já criadas; manter o passado e outras séries independentes. |

Aplicabilidade compara o início **original** resolvido de cada slot (início do dia da regra para Daily Task). Isso impede que uma remarcação mude a posição lógica do corte. Recorrência nova só emite slots cujo início original esteja na sua faixa `[from, until)` e dentro das datas civis da regra. Se o usuário selecionar uma ocorrência passada para edição de série, explicar que o efeito começa agora. Uma correção individual histórica é explícita e versionada; nunca muda os instantes reais de execução. O formulário mostra data inicial/âncora/dia mensal da regra nova para confirmação, sem inferir a nova sequência a partir de uma exceção remarcada.

Exceções anteriores não desaparecem com a edição de série. As atingidas pela substituição continuam como slots individuais preservados, com a configuração original e data nominal reservada na regra substituta. Apontamentos já vinculados também preservam seu slot/configuração, inclusive se o padrão novo não gerar mais aquela data. A prévia lista os preservados e não gera substituto para a mesma data nominal da série; a data efetiva remarcada pode coincidir com outra ocorrência legítima, que produz apenas aviso de sobreposição. Não migrar automaticamente uma exceção para um slot parecido. Snapshots anteriores permitem recuperar a previsão anterior à edição sem mutar apontamentos.

Encerrar série fecha a faixa futura sem nova regra, mantendo cancelamentos e o histórico. Mostrar compromissos individuais preservados ainda futuros: encerramento da série por si só não os resolve. Cancelar cada um explicitamente quando necessário. Eventual usa a mesma identidade/versionamento, com apenas escopo individual. Não oferecer exclusão física de planejamento nesta versão.

### 5. Proteções de Activity Management e referências futuras

Calcular `hasSchedules`, `hasUnresolvedFutureCommitments` e `hasOtherProtectedLinks` do mesmo snapshot transacional que alimenta `ActivityService` e a validação de transições. Fazer essa avaliação também em commit, recepção/mescla e resolução; proteção só no formulário seria insuficiente.

- Qualquer agregado histórico associado impede excluir a atividade e mudar Fixed/Flexible. Exceções canceladas não apagam a dependência histórica.
- Eventual ou exceção **remarcada** e ainda aplicável é compromisso individual. Cancelada está resolvida; ocorrência recorrente apenas virtual não bloqueia conclusão. Para Time Block, bloquear se seu fim é posterior a `now`, incluindo bloco em andamento; para Daily Task, bloquear enquanto o fim de seu dia civil é posterior a `now`. Consultar todos esses fatos finitos, não somente a janela da tela. Uma exceção apenas cancelada não vira compromisso.
- Concluir ainda bloqueia `time-entry` aberto. Ao concluir, não truncar intervalos planejados anteriores; suprimir projeção de slots cujo início original esteja no período Completed. Usar `completedAt` aberto e `completionPeriods` fechados da #13, em intervalos `[completedAt, reactivatedAt)`. Daily Task usa início de seu dia como marcador lógico, sem converter isso em duração prevista.
- Reativar não reinicia a regra nem faz backfill durante a conclusão. Série ainda vigente volta a projetar slots posteriores aplicáveis; eventuais cancelados e segmentos encerrados não são reabertos. Um bloco iniciado antes da conclusão mantém seu intervalo histórico integral.

Aceitar `occurrenceRef` em fixtures de `time-entry` somente quando o planejamento/configuração/data nominal forem resolvíveis no histórico e pertencerem à mesma atividade. Não implementar check-in, associação automática ou mudança de apontamentos reais. A consulta de previsão expõe dados para #20, mas não soma duração de Daily Tasks nem transforma cancelados em previsão zero.

### 6. Transações, codec e concorrência

Criar serviço de planejamento usando leitura consistente e `controller.commit`, com baseline `{documentId, records}` como no cadastro corrigido em 1.2.2. Confirmação de metadados não invalida formulário; mudança real exige revisão. No-op normalizado não acrescenta snapshot nem outbox. Dados e intenção permanecem na mesma transação, preservando tentativa/fila existentes, conta e geração da sessão.

Registrar validators do novo tipo e integridade entre registros no domínio; codec local/remoto usa os mesmos contratos. Validar segmentos, cadeias sem ciclos, datas, exceções referenciáveis, definições imutáveis por ID, positividade dos intervalos explícitos e relação com atividade. Validar que conclusão e compromisso futuro não resolvido não coexistem: para um período de conclusão histórico, usar seu instante inicial e snapshots aplicáveis naquele momento, sem invalidar um eventual novo criado após reativação. Cópias isoladamente válidas que juntam conclusão e compromisso conflitante devem bloquear a mescla.

A validação estrutural continua síncrona. Compor o port temporal com os validators no ponto de montagem, repassando o mesmo contexto ao controller, serviços e codecs de IndexedDB/Drive; não importar o adapter no domínio nem validar fusos com uma dependência implícita do navegador. Ausência desse contexto ao receber `schedule` deve bloquear como incompatibilidade, nunca aceitar somente a parte cadastral. Validar transições contra a versão anterior disponível: snapshots existentes não podem ser modificados ou removidos, e novos segmentos exigem atividade Active. Uma atividade Completed admite somente correção/cancelamento explícito de fatos existentes, sem criar nova regra.

`schemaVersion: 1` e os registros anteriores continuam válidos; a nova espécie possui payload v1 e não exige migração em leitura nem banco novo. Cliente anterior rejeita `schedule` desconhecido, preserva cópias e interrompe envio; orientar atualizar ambos os dispositivos antes do uso. Payload futuro desconhecido continua bloqueado. O novo contrato de referência é validado integralmente e não enfraquece a validação existente de intervalos reais.

Dois snapshots divergentes na mesma revisão/série não são unidos por data; mostrar conflito existente com descrições legíveis de atividade, regra, corte e exceções. A resolução seleciona um agregado íntegro, preserva as versões de recuperação e as séries independentes. Exclusão de atividade em conflito com novo planejamento e reativação/conclusão concorrentes passam pela validação integral. Não remover cancelamentos porque uma cópia antiga não os conhece.

Na seleção explícita, o envelope do registro conserva `resolvedRevisions` com as revisões local/remota resolvidas. Essa evidência permite reconhecer a troca de ramo escolhida sem exigir que o ramo selecionado contenha os snapshots do ramo descartado, que continuam na recuperação. Uma edição local comum não pode criar ou alterar esse marcador; permanece sujeita à regra de acrescentar snapshots imutáveis. O teste de resolução deve conferir o envio subsequente, além de remover o painel de conflito.

### 7. Área de gerenciamento e experiência

Acrescentar `/#/time-tracker/schedules` e submenu Planejamentos sem mudar o destino inicial Atividades. Manter controlador ativo na navegação interna. A página possui seleção **Configurações e séries / Ocorrências**; a primeira lista definições inclusive sem ocorrência na janela, a segunda exibe projeção por período. Na segunda, iniciar na semana atual de segunda a domingo, com anterior/próxima/Hoje e seleção de datas limitada a 366 dias. Isso é lista/tabela, sem grade, drag ou resize.

Filtrar por atividade, categoria, modalidade e estado vigente/cancelado/histórico; buscar atividade por nome. Paginar resultados filtrados em 20, retornar à primeira página quando filtros/janela mudarem e ajustar página após mudanças. Ordenar ocorrências por data/instante no fuso indicado e chave como desempate; Daily Tasks ficam identificadas sem horário. A tabela de séries mostra regra, fuso, vigência e ações; os detalhes permitem histórico de snapshots/cancelamentos com linguagem de planejamento, sem expor JSON ou IDs como informação principal.

Formulário seleciona atividade Active existente e exibe características herdadas. Dados da regra mudam conforme tipo; mostrar fuso, resumo textual, amostra limitada de próximas ocorrências e indicação de dia seguinte. Alterar atividade de um planejamento existente não é permitido: cancelar/encerrar e criar outro preserva a relação original. Consulta histórica continua disponível quando a atividade está Completed; criar regra nova exige reativar. Remarcar/cancelar fatos já existentes não reativa a atividade.

Edição/cancelamento pede escopo pertinente, com confirmação contextual. Aviso de sobreposição usa interseção UTC positiva de Time Blocks, exclui a própria chave e ignora cancelados/Daily Tasks. Prévia verifica somente a janela exibida e informa isso, inclusive para séries abertas. Não prometer verificação infinita. Ao salvar, recalcular a prévia sobre a base validada.

Reutilizar estilos e acessibilidade cadastrais: tabela semântica adaptada ao celular, rótulos, foco inicial/retorno, erros associados/anunciados, botões protegidos contra envio duplo e temas. Preservar rascunho ao rejeitar obsolescência na mesma identidade; limpar na troca/logout. Sem base local, orientar Sincronização. Após commit local fechar formulário e mostrar pendência; falha remota não pede recadastrar. Formato inválido/conflito bloqueia mutações e encaminha à recuperação. Atualizar mensagens que ainda anunciam planejamento como futuro.

### 8. Evidências e rastreabilidade

| Aceitação #16 | Testes/evidências previstos |
| --- | --- |
| AC-01 | Admissão Active, matriz de modalidade e formulário eventual; ausência de duração em Daily Task. |
| AC-02 | Cinco padrões, datas inclusivas, regras inválidas, consulta limitada distante, ausência de escrita em leitura. |
| AC-03 | Janeiro/fevereiro/março de 2027 e 2028, meses de 30 dias. |
| AC-04 | Semana iniciada no meio, passagem de ano, alternância e exceção sem deriva. |
| AC-05 | Intervalos positivos/iguais/overnight, interseção e limites exatos. |
| AC-06 | Port e adapter real com dois fusos, gaps/overlaps, precisão de minuto e fatos UTC preservados. |
| AC-07 | Múltiplas séries da mesma atividade, características herdadas e identidades independentes. |
| AC-08 | Três escopos, múltiplos cortes, snapshots passados, exceções preservadas e referências de apontamentos sem mudanças. |
| AC-09 | Cancelamento durável, remarcação de fora para dentro da janela, deduplicação e histórico após refresh. |
| AC-10 | Sobreposição informativa, adjacência, overnight e prévia limitada que não altera dados. |
| AC-11 | Eventuais/remarcações fora da janela, bloqueio de conclusão, períodos Completed/reativação e dependência histórica real no cadastro. |
| AC-12 | Rota privada direta, formulários/listas mobile/desktop, 21 itens, IndexedDB real, Drive desconectado, reconexão e segundo contexto sequencial. |

Complementar com falha atômica, no-op, baseline alterada somente por sync, alteração real em outra aba, logout durante promessa, codec legado/desconhecido, mescla de séries distintas e conflito na mesma série. Preservar regressões de Atividades/Categorias, Conexão e Mangás. Fixtures de execução/relatórios provam contratos; não equivalem à homologação integrada de #18/#20 nem a Drive/login reais.

## Risks / Trade-offs

- Histórico aumenta o documento por edição → snapshots de configuração, janela limitada e medição de tamanho/tempo com amostras; sem materialização diária ou compactação destrutiva.
- Fuso e cortes civis são difíceis de verificar manualmente → port temporal com adapter testado, datas determinísticas e testes de DST/interseção; política e avisos explícitos.
- Snapshots do mesmo agregado conflitam mesmo em datas diferentes → resolução conservadora já existente, orientação de uso sequencial e cópias de recuperação; sem prometer colaboração simultânea.
- Exceções preservadas podem manter compromissos após editar/encerrar série → revisão lista esses fatos e conclusão verifica todos, sem limpeza silenciosa.
- Cliente antigo não suporta planejamentos → bloquear gravação, atualizar dispositivos e conservar conteúdo original. Rollback não faz downgrade do documento.
- Features consumidoras ainda ausentes → resolver referências e previsões com fixtures controladas; homologação integrada permanece nas issues correspondentes.

## Migration Plan

1. Quando o usuário pedir aplicação da proposta, confirmar `dev`, alvo aprovado e evidência do aceite anterior. Implementar primeiro contratos/port/projetor e depois comandos, codec/dependências e UI. Não adicionar uma feature de versão diferente.
2. Aceitar documentos 1.1/1.2 sem `schedule`, sem regravar apenas por abrir. Fazer round-trip de extras, outbox, base e recuperação. Atualizar `docs/time-tracker-storage-contract.md`, acrescentar `docs/time-tracker-scheduling-contract.md` e seus links em `docs/README.md` na implementação, sem antecipar tag documental.
3. Em dev, alinhar `package.json`, campos correspondentes do lockfile e seleção `.release.json` somente à change 1.3.0. Preparar relatório `docs/releases/1.3.0.md` com roteiro, resultados e limitações reais.
4. Executar em Node 22 `npm ci`, lint, tipos, testes, check de release, build, Playwright e OpenSpec estrito. Abrir imediatamente PR dev → main e fornecer teste local com `npm run dev -- --host 127.0.0.1`, rota Planejamentos, exemplos de recorrência/escopos, refresh e sincronização. Nenhum teste exige credenciais no repositório.
5. Cada fix relatado da aplicação após essa entrega incrementa patch em pacote, lockfile e `## Version` da change e atualiza as evidências no mesmo PR. Aguardar merge exclusivo do titular; não criar tag antecipada, não habilitar auto-merge.
6. Após merge, workflow Prod valida o commit final, cria tag imutável `v<versão-final>`, publica o mesmo artefato e verifica Pages. Produção não incrementa pacote nem cria commit na main. Conferir versão pública, SHA/tag, execução, URL e homologação antes da #17.

Este PR inicial contém apenas planejamento: mantém aplicação 1.2.2, `.release.json` e `docs/release.json` intactos. Revisá-lo significa revisar proposta/specs/design/tarefas; não há aplicação 1.3.0 para testar. Rollback futuro da UI preserva documento e banco; cliente incompatível deve parar sem sobrescrever, sem mover tags existentes.

## Esforço de reasoning recomendado

Usar **High (alto)** ao aplicar a proposta. A complexidade está na combinação de recorrência civil, fuso/DST, cortes de vigência, identidade e exceções, proteções de conclusão e reconciliação. Implementar e validar por grupos das tarefas, mantendo os testes temporais e transacionais como evidência. Não é necessário alterar o modelo escolhido pelo usuário nem iniciar agentes paralelos.
