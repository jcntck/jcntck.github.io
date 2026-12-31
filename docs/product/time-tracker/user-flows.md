# Time Tracker — fluxos de usuário

**Estado:** fluxos funcionais gerais do MVP aprovados no discovery. Detalhes de interação visual e implementação permanecem para as respectivas features. Não é especificação de layout nem contrato técnico.

Referências: [visão](README.md), [regras de negócio](business-rules.md), [modelo conceitual](domain-model.md), [issue #11](https://github.com/jcntck/jcntck.github.io/issues/11).

## UF-01 — Cadastrar ou reutilizar uma atividade

1. Usuário seleciona uma categoria existente ou cadastra uma.
2. Seleciona uma atividade existente ou cadastra nome, critério principal e modalidade de planejamento; para Time Block, define flexibilidade.
3. A atividade ativa passa a estar disponível para planejamentos e apontamentos.
4. Exclusão de categoria com atividades e exclusão de atividade com apontamentos são impedidas.

## UF-02 — Planejar a rotina

1. Usuário consulta a semana e as tarefas diárias.
2. Para um bloco de horário, seleciona data e intervalo (por exemplo, seleção por clique e arraste no calendário desktop, conforme esboço).
3. Escolhe atividade compatível já cadastrada, configuração eventual, diária, semanal, quinzenal ou mensal, datas e horários previstos. Para tarefa diária, seleciona data sem reservar intervalo. Se o bloco cruzar a meia-noite, indicar o dia seguinte de forma explícita.
4. Salva o planejamento; recorrências são projetadas para a janela visualizada.
5. Se houver sobreposição de blocos, exibe aviso visual sem impedir o salvamento.
6. Ao editar série, usuário escolhe somente esta ocorrência, esta e futuras ou todas as ocorrências planejadas. O histórico real não é alterado. Cancelamento individual é preservado.

## UF-03 — Executar uma atividade planejada

1. Usuário seleciona ocorrência no calendário ou na lista diária.
2. Sistema disponibiliza check-in; o instante atual é o padrão.
3. Ao iniciar, registra apontamento relacionado à atividade e ocorrência.
4. Durante a execução há uma única atividade ativa.
5. Usuário realiza check-out; a duração decorre dos instantes reais.
6. Se necessário, retoma a mesma ocorrência por outro apontamento. O calendário representa ocorrências futuras planejadas com bordas tracejadas e execuções realizadas com preenchimento, sem exigir sobreposição da previsão com a execução. A previsão continua disponível para análise.

## UF-04 — Quick Actions e troca de atividade

Contrato da implementação 1.6.0: [ações rápidas](../../time-tracker-quick-actions-contract.md). Continuar troca e Confirmar troca são as duas confirmações; cadastro/seleção de vínculo não contam. Daily Tasks atendidas por fato vinculado ou execução da atividade no dia/fuso saem das sugestões, permanecendo repetíveis por calendário/favoritas. Favoritas são referências ordenadas, removíveis sem alterar histórico. [Roteiro/estado da entrega](../../releases/1.6.0.md).

```mermaid
flowchart TD
    A["Selecionar atividade rápida"] --> B{"Há outra atividade ativa?"}
    B -->|Não| C["Check-in"]
    B -->|Sim| D["Confirmar troca"]
    D -->|Cancelar| E["Manter atividade atual"]
    D -->|Confirmar| F["Check-out anterior e check-in seguinte no mesmo instante"]
```

Ações favoritas manuais com ordem configurável são combinadas com atividade atual, previsão do horário, próxima atividade e Daily Tasks ainda não executadas. Ficam nas seções do Time Tracker, sem integração ao shell global. Check-out explícito finaliza a atividade atual; selecionar a mesma atividade ativa não cria apontamento. Em troca, cancelar a confirmação não altera apontamentos. O instante comum é o da confirmação; troca local integral ou nenhuma alteração. Mecanismos de gravação e recuperação serão refinados no OpenSpec.

## UF-05 — Registrar execução espontânea

1. Usuário escolhe atividade existente ou utiliza cadastro espontâneo mínimo (nome, categoria, critério; modalidade padrão Daily Task, com escolha Time Block antes de confirmar; modalidade imutável após cadastro).
2. Se houver correspondência inequívoca a uma ocorrência, vincula automaticamente; se houver opções ambíguas, usuário escolhe uma ou registra como espontâneo; se não houver correspondência, registra sem vínculo com ocorrência.
3. Se outra atividade estiver ativa, o fluxo padrão de #18 impede novo check-in até finalizar; a partir de Quick Actions (#19) aplica UF-04. Caso contrário, inicia pelo horário atual.
4. Check-out e relatórios seguem as mesmas regras dos demais apontamentos.

## UF-06 — Corrigir ou registrar intervalo retroativo

1. Usuário informa atividade e instantes reais de início e fim ou edita um apontamento existente.
2. Sistema impede horários reais futuros, término menor/igual ao início e sobreposição com outro intervalo real.
3. Se houver conflito, impede a alteração e informa o apontamento conflitante para correção manual.
4. Caso válido, registra a correção; as projeções analíticas são recalculadas.
5. Intervalos que cruzam meia-noite continuam um único apontamento; a duração é distribuída pelos limites dos períodos de análise. Apontamento aberto permanece ativo até encerramento explícito. Excluir exige dupla confirmação; correção/exclusão histórica permanece possível em atividade concluída.

Durante o MVP, a correção é iniciada manualmente; os avisos de registros faltantes e a resolução assistida de conflitos serão evolução posterior.

## UF-07 — Concluir ou reativar uma atividade

1. Usuário solicita concluir uma atividade ativa; se possuir apontamento ativo ou compromissos individuais futuros não resolvidos, resolver previamente.
2. A atividade deixa de receber novos planejamentos e apontamentos e de projetar recorrências futuras; o histórico permanece.
3. Usuário pode reativá-la ou criar outra atividade independente a partir da anterior, com referência de origem para consolidação analítica.
4. Se houver apontamento ativo ou compromisso individual futuro não resolvido, impedir conclusão até resolução prévia.

## UF-08 — Consultar relatórios

1. Usuário escolhe recorte diário, semanal, mensal ou anual.
2. Consulta distribuição de duração por categoria (macro).
3. Consulta atividades (micro), incluindo duração real, quantidade de apontamentos, dias distintos, médias, participação e previsão/diferença quando aplicáveis.
4. A previsão utiliza o planejamento vigente do período, excluindo cancelamentos; a execução espontânea integra os dados reais.
5. Sem previsão de duração aplicável, a diferença é não aplicável. Em período em andamento, exibir previsão total e transcorrida, comparar com o trecho transcorrido; não incluir apontamentos ainda abertos no histórico. Em agrupamentos, total real inclui todas as atividades e diferença apenas as comparáveis. Para Frequency, incluir dias distintos planejados quando aplicável, sem metas ou notas. Indicadores não emitem julgamentos de sucesso ou falha.

## Evolução pós-MVP

- Avisos de apontamentos faltantes e central de pendências.
- Resolução assistida de conflitos mediante escolha, incluindo realocação em cascata para flexíveis e tratamento de cancelamentos de compromissos fixos.
- Sincronização bidirecional Google Calendar, com check-in/out exclusivos do Time Tracker e regras de exclusão já registradas.

## Decisões gerais de interface do MVP

- O planejamento pelo calendário utiliza atividades previamente cadastradas; cadastro inline será considerado se a experiência justificar.
- Ocorrências futuras planejadas têm borda tracejada; execuções realizadas têm preenchimento. Não exigir sobreposição visual nem duas colunas de previsão versus execução no MVP. A previsão não é eliminada dos dados analíticos.
- Quick Actions ficam disponíveis dentro do Time Tracker, não em todo o My Hub.
- Desktop: semana de segunda a domingo, grade de 24h com rolagem inicial próxima ao horário atual; mobile: dia selecionado e seletor semanal. Daily Tasks acima da grade. Dia, hora, próxima atividade e navegação temporal disponíveis.
- Desktop: seleção, movimento e resize em passos de 15 min. Clique consulta detalhes, double click permite editar diretamente no formulário (precisão de minuto). Após movimento/resize, mostrar formulário pré-preenchido e exigir confirmação antes de gravar; escolha de escopo para séries.
- Mobile: toque para abrir formulário, criar e editar; drag e resize não são requisitos do MVP.
- Detalhes de layout original, execução parcial e acessibilidade serão refinados no OpenSpec.

Voltar à [visão do produto](README.md).
