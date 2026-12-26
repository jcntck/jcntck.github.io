# Time Tracker — regras de negócio

**Estado:** regras funcionais gerais do MVP validadas no discovery e no refinamento das oito features de 1.0.0 a 1.7.0. Permanecem questões de design técnico e casos específicos a refinar em OpenSpec. A visão pós-MVP tem escopo geral validado, sem versões aprovadas.

Referência: [visão do produto](README.md), [discovery #11](https://github.com/jcntck/jcntck.github.io/issues/11).

## 1. Gerenciamento de atividades — MVP

| ID | Regra |
| --- | --- |
| BR-001 | Uma atividade pertence a uma categoria; a categoria permite análise macro e a atividade, análise micro. |
| BR-002 | Uma atividade possui um critério principal de acompanhamento: Duration ou Frequency. |
| BR-003 | Toda execução preserva sua duração real independentemente do critério principal. |
| BR-004 | Uma atividade pode ser reutilizada em múltiplos planejamentos e apontamentos. |
| BR-005 | Critério de acompanhamento e modalidade de planejamento são características independentes, definidas no cadastro da atividade. A execução espontânea não altera essas características. |
| BR-006 | Não há prazo obrigatório de validade da atividade nem tipo separado de atividade de escopo fechado ou contínuo. |
| BR-007 | Uma atividade pode ser executada sem planejamento prévio. |
| BR-008 | Remarcar uma ocorrência não duplica o cadastro da atividade. |
| BR-009 | Múltiplos apontamentos no mesmo dia são válidos. A análise distingue número de apontamentos, dias distintos de execução e duração total, sem exigir uma entidade de interrupção ou realização separada. |
| BR-021 | Se Duration e Frequency utilizarem a mesma estrutura de dados, o critério pode ser alterado e os dados históricos reinterpretados sem modificar os apontamentos originais. Se as estruturas divergirem, a alteração do critério após o primeiro apontamento será impedida. A confirmação da alternativa depende do refinamento técnico. |
| BR-022 | Uma atividade pode estar ativa ou concluída. Atividade concluída não recebe novos apontamentos nem planejamentos, mas permanece disponível para histórico e relatórios. |
| BR-023 | Uma atividade concluída pode ser reativada ou servir de base para criar uma nova atividade independente, preservando a possibilidade de análise histórica consolidada das atividades relacionadas. |
| BR-024 | A exclusão de atividade é permitida apenas quando não há apontamentos associados. |

### Critérios de acompanhamento e planejamento

- **Duration:** o indicador principal é o tempo dedicado.
- **Frequency:** os indicadores principais são quantidade de apontamentos e dias distintos com execução. A duração continua sendo registrada e analisável.
- Modalidades de planejamento: **Time Block** (intervalo previsto, fixo ou flexível) e **Daily Task** (data sem intervalo reservado).
- Uma execução sem planejamento é um contexto de execução, não uma terceira modalidade de cadastro.

Exemplos ilustrativos: estudo pode usar Duration e Time Block; mercado, Frequency e Daily Task. Uma interrupção que gere dois apontamentos em um dia resulta em dois apontamentos, um dia distinto e a soma das durações.

## 2. Planejamento — MVP

| ID | Regra |
| --- | --- |
| BR-010 | Uma atividade pode possuir planejamento recorrente ou eventual. |
| BR-011 | A edição de recorrência pode afetar somente a ocorrência selecionada, essa e as futuras ou todas as ocorrências planejadas, conforme a escolha do usuário. |
| BR-012 | Alterações no planejamento não modificam apontamentos reais já registrados. |
| BR-013 | Ocorrências canceladas individualmente são preservadas no histórico; a utilidade analítica será avaliada durante o uso. |
| BR-014 | Durante o MVP os conflitos de planejamento são resolvidos manualmente, sem cancelamento ou realocação automática. |
| BR-015 | O período de recorrência possui data inicial e pode ter data final opcional. A data final da recorrência não constitui meta ou prazo obrigatório da atividade. |
| BR-016 | Um Time Block possui data, horário previsto de início e horário previsto de fim obrigatórios. Uma Daily Task possui data, sem duração prevista artificial. |
| BR-017 | A característica Fixed/Flexible pertence à atividade. Compromissos fixos não são deslocados automaticamente; mudanças manuais são possíveis. |
| BR-018 | Uma atividade concluída deixa de gerar novas ocorrências recorrentes após a conclusão, sem cancelar ocorrências futuras apenas virtuais. |
| BR-019 | A conclusão preserva apontamentos e planejamento histórico. |
| BR-020 | Alterações individuais de recorrência preservam o restante da série. |
| BR-025 | O planejamento histórico deve poder ser reconstituído com as configurações vigentes em cada período, incluindo exceções, evitando que mudanças posteriores reescrevam indevidamente períodos anteriores. A análise inicial utiliza o planejamento vigente aplicável ao período. |

### Diretriz para refinamento técnico

**Aquilo que pode ser previsto ou reconstituído deterministamente a partir dos dados persistidos é virtual; os fatos, configurações e exceções necessários para essa reconstrução são persistidos.**

A projeção de recorrências, fixas ou flexíveis, não deve exigir materializar indiscriminadamente todas as ocorrências futuras. Compromissos individuais, remarcações individuais, cancelamentos, apontamentos reais e configurações necessárias à projeção devem ser preservados. A estratégia de snapshots ou vigência, identidade das ocorrências, estrutura física e tratamento de referências do Calendar serão definidos nos refinamentos técnicos. Não se trata de uma escolha de banco de dados ou aprovação de schema.

## 3. Execução e apontamentos — MVP

| ID | Regra |
| --- | --- |
| BR-026 | Somente uma atividade pode estar em execução simultaneamente. |
| BR-027 | O check-in utiliza o horário atual por padrão. |
| BR-028 | O check-out utiliza o horário atual por padrão. |
| BR-029 | Os horários reais podem ser corrigidos manualmente, respeitando a integridade dos intervalos. |
| BR-030 | É permitido registrar apontamentos retroativos com início e fim explícitos. |
| BR-031 | A duração real é calculada pela diferença entre início e fim. |
| BR-032 | Atividades passivas simultâneas não são contabilizadas. |
| BR-033 | A troca rápida de atividade encerra a anterior e inicia a seguinte no mesmo instante. |
| BR-034 | Um apontamento pode existir sem ocorrência planejada. Quando houver uma ocorrência planejada vinculada, múltiplos apontamentos podem se associar a ela, permitindo retomar uma atividade após interrupções. |
| BR-035 | Apontamentos reais não podem se sobrepor. No MVP, uma correção que cause sobreposição deve ser impedida e indicar o conflito para resolução manual. Ajustes simultâneos assistidos podem ser avaliados conforme necessidade de uso. |
| BR-036 | Um apontamento que cruza a meia-noite permanece um único registro. Sua duração é distribuída entre os períodos de análise pela interseção do intervalo real com os limites do período. |
| BR-037 | A quantidade de apontamentos por período considera o instante de check-in, sem duplicar o registro ao cruzar períodos. O número de dias distintos com execução considera os dias nos quais houve duração real positiva. |

### Interseção temporal

Para relatórios, selecionar apontamentos cujo início é anterior ao fim do período consultado e cujo fim é posterior ao início do período. A duração de cada interseção é a diferença positiva entre o menor fim e o maior início. Limites de dia, semana, mês ou ano consideram o fuso horário do usuário. Armazenamento de instantes em UTC é a diretriz técnica proposta; nenhuma estrutura física foi definida.

Exemplo: um apontamento iniciado às 23h e terminado à 01h do dia seguinte representa um apontamento, duas horas totais, uma hora em cada dia e dois dias distintos de execução. Na contagem por data, o apontamento pertence ao dia do check-in.

## 4. Quick Actions — MVP

| ID | Regra |
| --- | --- |
| BR-038 | O conjunto de ações rápidas combina atividades favoritas configuradas manualmente e ações contextuais derivadas do planejamento do dia e da atividade em execução. |
| BR-039 | Iniciar uma atividade quando não há outra ativa e finalizar a atividade explicitamente são ações diretas, utilizando o horário atual por padrão. |
| BR-040 | Ao solicitar a troca de uma atividade ativa para outra, apresentar confirmação (double check) antes de executar a operação. Cancelar a confirmação não altera apontamentos nem dispara escritas de troca. Não usar undo como fluxo principal de prevenção de trocas acidentais. |
| BR-041 | Após a confirmação, o check-out da atividade anterior e o check-in da nova usam o mesmo instante, preservando a regra de exclusividade e evitando intervalos artificiais. |
| BR-042 | Ações rápidas reutilizam atividades cadastradas e permitem execução espontânea mesmo sem ocorrência planejada. |
| BR-043 | A criação espontânea de uma atividade ainda não cadastrada usa formulário mínimo com nome, categoria e critério de acompanhamento. A modalidade inicial padrão é Daily Task, com opção Time Block antes de confirmar o cadastro. A modalidade é imutável após cadastro (BR-065). |
| BR-044 | Ações rápidas devem estar disponíveis em computador e celular; formulários detalhados ficam reservados a cadastro e exceções. |

A confirmação de troca evita persistências desnecessárias causadas por cliques acidentais. Estrutura física dos favoritos, apresentação contextual, tratamento de falhas de sincronização e experiência visual serão refinados na feature #19. O instante comum da troca é o da confirmação (BR-087).

## 5. Time Analytics — MVP

| ID | Regra |
| --- | --- |
| BR-045 | A análise macro consolida indicadores por categoria; a análise micro apresenta indicadores por atividade e pode consolidar atividades relacionadas. |
| BR-046 | O MVP disponibiliza recortes diário, semanal, mensal e anual. Intervalos personalizados e comparativos entre períodos ficam para avaliação posterior. |
| BR-047 | Os indicadores incluem duração total real, quantidade de apontamentos, dias distintos com execução, duração média por apontamento e participação no tempo total contabilizado. Tempo previsto e diferença são exibidos quando aplicáveis. |
| BR-048 | O critério principal Duration/Frequency determina quais indicadores recebem maior destaque, sem impedir a consulta dos demais indicadores aplicáveis. |
| BR-049 | O percentual de distribuição utiliza o total de tempo contabilizado no período como denominador, e não todas as horas civis do período. |
| BR-050 | Execuções espontâneas integram a duração real da atividade. Se houver previsão aplicável no período, a comparação inclui a duração real total, inclusive execuções espontâneas. |
| BR-051 | Sem previsão de duração aplicável no período, informar a duração real; não apresentar diferença previsto versus realizado como se o previsto fosse zero. |
| BR-052 | Ocorrências canceladas ficam fora do tempo previsto vigente usado no relatório principal, permanecendo no histórico. |
| BR-053 | A diferença de duração é real menos previsto. Os indicadores são neutros: diferenças positivas ou negativas não são automaticamente classificadas como sucesso ou falha. |

Exemplo: previsão de 4h e realização de 5h, das quais 1h espontânea, resultam em duração real de 5h e diferença de +1h. Uma atividade sem previsão apresenta somente a duração real e os demais indicadores aplicáveis.

## 6. Regras complementares do modelo conceitual — MVP

| ID | Regra |
| --- | --- |
| BR-054 | Uma atividade pode possuir múltiplas configurações de planejamento simultâneas, por exemplo uma série de dias úteis e outra de fim de semana. |
| BR-055 | Uma atividade criada a partir de outra preserva uma referência explícita à atividade de origem para análise histórica consolidada, sem depender da igualdade de nomes. Ambas permanecem independentes operacionalmente. |
| BR-056 | Um apontamento iniciado sem selecionar explicitamente uma ocorrência planejada pode ser associado automaticamente quando houver correspondência inequívoca de atividade e contexto. Sem ocorrência correspondente, é espontâneo. Casos ambíguos seguem BR-060. |
| BR-057 | Categorias podem ser renomeadas e somente excluídas quando não houver atividades associadas, inclusive concluídas. |
| BR-058 | Uma atividade pode ser transferida para outra categoria; os relatórios históricos refletem a classificação atual. |
| BR-059 | Blocos planejados podem se sobrepor; o sistema sinaliza o conflito visualmente sem impedir o salvamento. Essa regra não permite sobreposição de apontamentos reais e não equivale ao aviso pós-MVP de apontamentos faltantes. |
| BR-060 | Se houver múltiplas ocorrências candidatas para uma associação de apontamento, o usuário pode selecionar uma delas ou registrar como espontâneo. Somente correspondências inequívocas são associadas automaticamente. |
| BR-061 | No calendário do MVP, ocorrências futuras planejadas são apresentadas com borda tracejada e execuções realizadas com preenchimento. Não é necessário sobrepor previsão e execução em uma mesma representação visual; os dados de previsão permanecem disponíveis para análise. |
| BR-062 | O planejamento a partir do calendário utiliza uma atividade previamente cadastrada. Cadastro inline durante o planejamento pode ser avaliado se o fluxo se mostrar custoso. |
| BR-063 | No MVP, Quick Actions estão disponíveis nas seções do Time Tracker, sem integração ao shell global dos demais módulos. |

## 7. Regras complementares do refinamento de Activity Management

| ID | Regra |
| --- | --- |
| BR-064 | Nome é obrigatório para categorias e atividades. Categorias equivalentes por nome são impedidas; duas atividades ativas com nome equivalente na mesma categoria são impedidas. Nomes iguais em categorias distintas ou entre atividade ativa e concluída são permitidos. Comparar desconsiderando caixa e espaços supérfluos. |
| BR-065 | A modalidade de planejamento Time Block ou Daily Task é imutável após o cadastro, por representar naturezas distintas. Em caso de erro, excluir e cadastrar novamente quando permitido; se houver histórico, concluir e criar outra atividade relacionada. Fixed/Flexible pode ser alterado somente enquanto não existirem planejamentos associados. |
| BR-066 | Impedir conclusão enquanto houver apontamento em execução ou compromisso individual futuro não resolvido. Encerrar apenas a projeção das recorrências futuras, preservando histórico e evitando descarte silencioso de compromissos individuais. |
| BR-067 | O cadastro espontâneo via Quick Actions utiliza Daily Task como padrão e permite escolher Time Block antes da confirmação, sem permitir alteração posterior da modalidade. Para atividades que exigem planejamento, priorizar o fluxo padrão de cadastro e planejamento. |

Referência: [#13 — Activity Management](https://github.com/jcntck/jcntck.github.io/issues/13).

## 8. Regras complementares do refinamento de Activity Scheduling

| ID | Regra |
| --- | --- |
| BR-068 | O MVP oferece planejamento eventual, recorrência diária, semanal, quinzenal e mensal. Recorrência anual não integra o MVP. |
| BR-069 | Recorrência mensal usa o dia civil configurado, ou o último dia do mês se aquele dia não existir; mês seguinte retoma o dia originalmente configurado quando disponível. |
| BR-070 | A data inicial de uma recorrência quinzenal ancora as semanas alternadas; remarcação individual não altera a sequência. |
| BR-071 | Time Block pode atravessar a meia-noite. Término posterior ao início representa o mesmo dia; término anterior representa o dia seguinte e deve ser indicado explicitamente ao usuário; início e fim iguais são inválidos. O intervalo permanece único, distribuído entre períodos por interseção. |
| BR-072 | Recorrências preservam horário/data civil e fuso de referência; instantes absolutos e instantes projetados utilizam UTC. Mudança de fuso do dispositivo não reescreve silenciosamente a recorrência. |
| BR-073 | A área de gerenciamento de planejamentos e séries existe independentemente do calendário visual e permanece disponível após sua introdução. |

Referência: [#16 — Activity Scheduling](https://github.com/jcntck/jcntck.github.io/issues/16).

## 9. Regras complementares do refinamento de Calendar Interface

| ID | Regra |
| --- | --- |
| BR-074 | A visão desktop é semanal, segunda a domingo, com grade de 24h e rolagem inicial próxima ao horário atual; no mobile, visão diária com seletor semanal. |
| BR-075 | Daily Tasks aparecem em região própria acima da grade. A interface indica dia/hora atuais, posição do horário atual, próxima atividade prevista e permite navegar/retornar a Hoje. |
| BR-076 | No desktop, seleção por arraste, movimento e redimensionamento trabalham com passos de 15 minutos. O formulário aceita horários em minutos sem essa restrição. |
| BR-077 | Clicar no bloco permite consultar detalhes e ações; double click abre o formulário de edição. Arrastar/redimensionar abre formulário pré-preenchido, sem persistir a alteração antes da confirmação; cancelar não modifica o planejamento. |
| BR-078 | No celular, tocar no bloco abre o formulário e o planejamento pode ser criado/editado por interações de toque apropriadas; arrastar e redimensionar não são requisitos do MVP mobile. |

Referência: [#17 — Calendar Interface](https://github.com/jcntck/jcntck.github.io/issues/17).

## 10. Regras complementares do refinamento de Time Tracking

| ID | Regra |
| --- | --- |
| BR-079 | Check-in e check-out reais não podem representar instantes futuros; término deve ser estritamente posterior ao início. |
| BR-080 | No fluxo padrão, novo check-in enquanto existir atividade ativa é impedido e informa a atividade a finalizar. Troca em operação única pertence a Quick Actions. |
| BR-081 | Apontamento ativo permanece aberto e recuperável até check-out/correção explícita, inclusive ao atravessar dias, superar horário previsto ou recarregar. Não realizar check-out automático nem inferir término. |
| BR-082 | A exclusão de apontamento exige dupla confirmação e deve impedir restauração indevida por uma cópia antiga; cancelamento da confirmação não altera dados. |
| BR-083 | Pode-se corrigir ou excluir apontamentos já existentes de uma atividade concluída, sem reativação. Novos apontamentos continuam proibidos enquanto concluída. |

Referência: [#18 — Time Tracking](https://github.com/jcntck/jcntck.github.io/issues/18).

## 11. Regras complementares do refinamento de Quick Actions

| ID | Regra |
| --- | --- |
| BR-084 | Ações contextuais mostram atividade em execução, prevista para o horário atual, próxima atividade e Daily Tasks do dia ainda não executadas. |
| BR-085 | Daily Task executada deixa de ser sugerida como pendente; novas execuções permanecem possíveis por calendário/favoritas. |
| BR-086 | Favoritas são referências configuráveis e ordenáveis manualmente, sem limite fixo no MVP. Remover favorita não altera atividade/histórico; renomear ou reclassificar preserva associação; atividade concluída não aparece como ação disponível. |
| BR-087 | A troca usa o instante da confirmação para os dois apontamentos e é uma única operação local integral: ambas ações ocorrem ou nenhuma, preservando a anterior em caso de falha. A sincronização remota respeita a infraestrutura local-first, sem prometer transação distribuída. |
| BR-088 | Selecionar a própria atividade ativa não cria novo apontamento. |

Referência: [#19 — Quick Actions](https://github.com/jcntck/jcntck.github.io/issues/19).

## 12. Regras complementares do refinamento de Time Analytics

| ID | Regra |
| --- | --- |
| BR-089 | Em período em andamento, mostrar a previsão total e previsão até o instante da consulta; calcular a diferença principal considerando somente o intervalo transcorrido. Em período passado completo, usar toda a previsão vigente. |
| BR-090 | Apenas apontamentos finalizados compõem indicadores históricos consolidados; duração parcial de apontamento aberto fica na interface de execução, sem inferir seu término. |
| BR-091 | O total real agregado inclui atividades com e sem previsão; a diferença agrega apenas atividades com previsão aplicável. Exibir a base comparável explicitamente, sem tratar ausência de previsão como zero. |
| BR-092 | Para Frequency, apresentar também dias distintos planejados quando houver previsão aplicável. Não criar metas, percentual de cumprimento ou pontuação de desempenho. |
| BR-093 | Agregações por categoria ou continuidade de atividades não duplicam dias distintos. Médias utilizam numerador e denominador do mesmo conjunto de apontamentos; comportamento de amostra em fronteiras temporais, arredondamentos e períodos vazios será explicitado no refinamento técnico. |

Referência: [#20 — Time Analytics](https://github.com/jcntck/jcntck.github.io/issues/20).

## 13. Visão funcional pós-MVP

As regras abaixo registram decisões do discovery, não requisitos de implementação do MVP nem autorização de versões futuras:

- **Pending Entries:** avisos quando um horário planejado ou dia aplicável já passou sem resolução; correção por formulário com início e fim de cada apontamento.
- **Schedule Conflict Resolution:** oferecer escolhas de resolução ao usuário quando a execução ocupar uma janela planejada; permitir replanejamento em cascata de blocos flexíveis mediante confirmação. Compromissos fixos não são deslocados automaticamente. Cancelamentos individuais permanecem no histórico.
- **Google Calendar Integration:** sincronização bidirecional de compromissos; check-in/out são operações do Time Tracker. Exclusões do Calendar refletem sempre no Time Tracker; exclusão de evento externo iniciada no Time Tracker é opcional e exige dupla confirmação quando aplicável.
- **Evolução de Time Analytics:** relatórios adicionais, intervalos personalizados e comparativos entre períodos, conforme necessidade demonstrada.

O tratamento de conflitos, pendências e exclusões externas envolvendo histórico de execução ainda exige refinamento específico.

Pontos específicos ainda abertos incluem limites e validações técnicas de campos, tratamento de vínculos sem apontamentos ao excluir uma atividade e casos excepcionais das integrações. Não antecipar decisões técnicas nesses pontos.
