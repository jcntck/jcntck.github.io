# Time Analytics — MVP

## Why

O Time Tracker já preserva cadastros, planejamento histórico e execução real, mas ainda não permite compreender a distribuição do tempo. A [issue #20](https://github.com/jcntck/jcntck.github.io/issues/20) conclui o MVP com análise factual macro e micro, sem metas ou julgamentos automáticos.

## Version

`1.7.0`

Versão aprovada pelo titular no corpo da issue e na [visão do produto](../../../docs/product/time-tracker/README.md). O planejamento foi entregue antes da autorização de aplicação, preservando então a versão 1.6.1. Após novo pedido explícito do titular, o mesmo PR compatível entrega a implementação 1.7.0, com pacote, lockfile e seleção de release alinhados; merge/publicação/homologação continuam pendentes. O campo estruturado Target Version da issue ainda contém `1.0.0`; sua correção administrativa está pendente, sem invalidar a aprovação explícita de `1.7.0`.

## What Changes

- Disponibilizar Relatórios privados com dia, semana, mês e ano, navegação temporal e fuso de consulta explícito.
- Derivar duração real finalizada, previsão vigente total/transcorrida, diferença aplicável, contagem por check-in, dias distintos, média da amostra intersectante e participação no tempo contabilizado.
- Consultar categorias, atividades e continuidade histórica por `originActivityId`, preservando classificação atual e independência dos cadastros.
- Separar o total real da base comparável nos agrupamentos mistos; destacar Duration/Frequency sem ocultar os demais indicadores.
- Oferecer apresentação original, responsiva e acessível, com estados vazios, indisponíveis e incompletos honestos, sem persistir relatórios ou provocar escritas Drive pela consulta.
- Definir fórmulas, arredondamento, fronteiras temporais e fixtures determinísticas; mapear AC-01–AC-13 a tarefas e verificações no design.

Fora do escopo: datas personalizadas, comparação entre períodos, metas, cumprimento, notas, projeções avançadas, integração Google Calendar, pendências assistidas e alterações nos fluxos de execução/planejamento.

## Capabilities

### New Capabilities

- `time-tracker-analytics`: consulta temporal, indicadores e agrupamentos analíticos derivados dos fatos e configurações existentes, com semântica histórica e apresentação privada acessível.

### Modified Capabilities

- `time-tracker`: disponibilizar Relatórios no submenu e sua rota privada, mantendo Calendário como entrada e preservando as capacidades e cenários existentes.

Os contratos de `time-tracker-tracking`, `time-tracker-scheduling`, `time-tracker-activities`, `time-tracker-storage`, Calendar e Quick Actions são dependências preservadas, sem deltas próprios nesta proposta.

## Impact

Na futura implementação: novo domínio de analytics e apresentação, integração em `TimeTrackerPage.tsx`, uso de `getCatalog`/subscriptions e `CivilTime`, testes de domínio/contrato/UI/browser. Reaproveitar `intersection`, `closedPeriodFacts` e `projectSchedule`; não usar fragmentos visuais com execução aberta nem remover previsão já executada como faz o calendário. Nenhuma migração, novo serviço pago, novo documento Drive ou dependência de gráficos é necessária.

Fontes: [regras BR-036–037, BR-045–058 e BR-089–093](../../../docs/product/time-tracker/business-rules.md), [modelo](../../../docs/product/time-tracker/domain-model.md), [UF-08](../../../docs/product/time-tracker/user-flows.md), specs vigentes e código inspecionado em `52703bc` (mesma árvore da main `91933a6`). Dependências #13, #15, #16 e #18 estão encerradas; Quick Actions #19 tem homologação explícita e evidências separadas em [1.6.1](../../../docs/releases/1.6.1.md). Isso não presume testes privados, físicos ou de cotas não registrados.

A implementação exige novo pedido do titular. Ocorrerá em `dev`, com pacote/lockfile/seleção de release alinhados a `1.7.0`, PR para `main` formalmente associado à issue e entrega imediata para teste após os checks locais. Correções da aplicação nesse ciclo incrementam patch no mesmo PR; merge, avaliação e homologação pertencem ao titular. CI e produção serão acompanhados no SHA atual; só o workflow existente cria a tag e publica após o merge.

O PR de planejamento usou referência sem encerramento. Na entrega da aplicação, `Closes #20` vincula formalmente a issue e a fecha quando o titular integrar o PR; isso não equivale a produção ou homologação. Status nativo observado: `Backlog`; ferramentas permitem sua leitura via REST, mas não alteração nem descoberta das opções do campo. Mudanças reais para andamento/revisão ficam pendentes, sem substituí-las por texto ou por fechamento da issue.
