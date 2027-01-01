# Time Analytics — 1.7.0

Relatórios em `/#/time-tracker/reports` usa a base local validada da conta, sem persistir projeções nem gerar operações Drive. O controller continua responsável por sincronizar intenções anteriores, independentemente da consulta.

Dia, semana (segunda a domingo), mês e ano usam calendário civil e fuso IANA explícito, com início inclusivo/fim exclusivo convertidos para UTC. Daily Tasks mantêm sua data civil de origem; não representam 24h previstas. Atual retorna ao período corrente. Consultas futuras mostram previsão e diferença não aplicável.

Somente apontamentos finalizados vivos contribuem. Duração é a soma das interseções positivas; contagem considera check-in, dias realizados são união de datas com duração positiva. Aberto e exclusões ficam fora de todos os indicadores. Um finalizado 23h–01h tem uma hora em cada dia, uma contagem no primeiro dia e zero no segundo.

Média divide duração recortada pelo número de apontamentos finalizados com tempo no período. Portanto, no segundo dia do exemplo há amostra 1 e média 1h, mesmo com contagem de início zero. Agrupamentos recalculam a média e unem dias, sem somar dias repetidos. Participação usa todo tempo real contabilizado do período, inclusive no detalhamento. Sem denominador, mostrar Não aplicável. Milissegundos permanecem nos cálculos; duração arredonda ao segundo e percentuais a uma casa, sem forçar soma visual de 100%.

Previsão usa `projectSchedule`, vigências históricas, exceções e períodos de conclusão. Canceladas são excluídas, remarcações preservam identidade e previsão executada permanece. Janelas de 28 dias limitam expansão anual; memoização civil só dura a consulta. Múltiplos planos sobrepostos somam independentemente, com aviso.

Comparabilidade é determinada por atividade: previsão de duração positiva e íntegra no período completo. No atual, diferença é real finalizado menos previsão transcorrida; no passado, menos previsão total. Espontâneos dessa atividade entram no real comparável. Daily Task sem duração não se torna zero previsto. Agrupamentos mostram real comparável, previsão usada, real sem previsão e quantidade comparável. Exemplo: A real5h/prev4h e B real2h/sem previsão → total7h/base5h/sem2h/diferença+1h. Previsão incompleta conserva real/subtotais e impede diferença integral enganosa.

Categorias usam classificação atual. Continuidade sobe referências explícitas de origem e percorre a família, incluindo ramificações e categorias distintas; nomes não ligam cadastros. O subtotal é alternativo, não soma novamente ao macro. Critério Frequency destaca contagens/dias e Duration destaca duração, mantendo todos os indicadores disponíveis. Não há metas, notas ou julgamento de diferenças.

A página oferece controles rotulados, navegação por teclado, detalhes nativos, barras com texto equivalente, paginação de 20 após calcular totais e temas responsivos. Logout/troca removem a página por chave de identidade. Estados de base, desconexão, pendências e conflito são expostos; ausência de base não fabrica relatório vazio.

[Planejamento e matriz de aceitação](../openspec/changes/add-time-tracker-analytics/design.md) · [Entrega e roteiro](releases/1.7.0.md) · [Índice](README.md).
