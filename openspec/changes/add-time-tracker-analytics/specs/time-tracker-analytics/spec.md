# Time Analytics — Spec Delta

## Purpose

Permitir compreender duração, frequência e distribuição do tempo registrado por período, categoria, atividade e continuidade explícita, com comparação factual ao planejamento vigente e sem persistência de relatórios derivados.

## ADDED Requirements

### Requirement: Consultar períodos civis no fuso de referência
O sistema SHALL oferecer dia, semana de segunda a domingo, mês e ano civis, com navegação anterior/próximo e retorno ao período atual. SHALL indicar o fuso IANA da consulta, inicialmente o do dispositivo, permitindo alterá-lo explicitamente sem persistir preferências ou reescrever fatos. Limites SHALL ser início inclusivo e fim exclusivo convertidos para UTC, sem assumir dias de 24 horas.

#### Scenario: Navegar e trocar de recorte
- **WHEN** o usuário escolhe uma data e muda entre dia, semana, mês e ano
- **THEN** consulta o período que contém essa data, com rótulo dos limites e do fuso e indicadores macro/micro consistentes
- **AND** anterior/próximo deslocam um período civil inteiro e Atual retorna ao que contém o instante atual

#### Scenario: Ano bissexto e transição de fuso
- **WHEN** são consultados fevereiro de 2028, o ano de 2028 ou os dias 14/03/2027 e 07/11/2027 em America/New_York
- **THEN** os limites respeitam 29 dias, 366 dias e dias de 23/25 horas, respectivamente
- **AND** alterar o fuso explicitamente recalcula o recorte absoluto e não modifica as regras de planejamento

### Requirement: Consolidar somente execução finalizada por interseção
O sistema SHALL somar interseções temporais positivas de apontamentos finalizados e não excluídos com o período. SHALL incluir execução espontânea e de atividades concluídas. Abertos MUST ficar fora de todos os indicadores consolidados; sua duração parcial SHALL permanecer na interface de execução. Recortes MUST conservar identidade factual única e não gerar fragmentos persistidos.

#### Scenario: Cruzar meia-noite sem dividir o registro
- **WHEN** um apontamento finalizado vai de 23:00 a 01:00, sem transição de fuso
- **THEN** soma uma hora em cada dia e duas horas no período conjunto, mantendo uma identidade
- **AND** terminar no início ou começar no fim do período resulta em interseção zero

#### Scenario: Consultar execução aberta ou excluída
- **WHEN** existem apontamentos aberto, excluído e finalizado no mesmo período
- **THEN** somente o finalizado contribui para duração, contagens, dias, média e participação
- **AND** o relatório informa que execução em andamento não está incluída, sem inferir término ou comandar check-out

### Requirement: Distinguir contagem de início e dias com duração
O sistema SHALL contar apontamentos finalizados cujo check-in pertença ao período, uma vez por identidade. Dias realizados SHALL ser datas civis com interseção real positiva no fuso de consulta. Agregações SHALL unir conjuntos de identidades/datas, sem somar contagens de dias das linhas filhas.

#### Scenario: Continuar no dia seguinte
- **WHEN** um único apontamento finalizado atravessa 23:00–01:00
- **THEN** a contagem por check-in é um no primeiro dia e zero no segundo; cada dia tem um dia realizado
- **AND** no conjunto há um apontamento iniciado e dois dias realizados; término à meia-noite não soma o dia seguinte

#### Scenario: Deduplicar datas no agrupamento
- **WHEN** duas atividades da categoria têm dois apontamentos no mesmo dia e um em outro dia
- **THEN** a categoria apresenta três apontamentos iniciados e dois dias realizados
- **AND** continuidade histórica aplica a mesma união de datas

### Requirement: Calcular média com amostra explícita e distribuição pelo total
O sistema SHALL calcular média como duração real recortada dividida pelo número de identidades finalizadas com interseção positiva, exibindo o tamanho dessa amostra e distinguindo-a da contagem por check-in. Participação SHALL usar o tempo total real contabilizado no período como denominador, inclusive ao detalhar uma categoria ou continuidade. Não SHALL ocorrer divisão por zero.

#### Scenario: Média em fronteira de período
- **WHEN** o dia contém somente a continuação 00:00–01:00 de um apontamento iniciado às 23:00 do dia anterior
- **THEN** exibe duração 1h, zero apontamentos iniciados, amostra de um apontamento com tempo no período e média recortada de 1h
- **AND** a média agregada é recalculada sobre a união da amostra e não é média simples das médias filhas

#### Scenario: Denominador global e período vazio
- **WHEN** uma atividade registra 1h de um total contabilizado de 4h e o usuário abre seu detalhamento
- **THEN** sua participação permanece 25%, sem usar horas civis nem somente o subtotal filtrado
- **AND** com total zero, participação e média sem amostra são não aplicáveis; duração e contagem são zero

### Requirement: Reconstituir previsão histórica sem apagar fatos
O sistema SHALL usar configurações vigentes, exceções e períodos de conclusão preservados para projetar a previsão no período. SHALL excluir cancelamentos, preservar remarcações por identidade e incluir previsão de ocorrências já executadas. Múltiplos planejamentos SHALL contribuir independentemente, inclusive sobrepostos. Daily Task MUST NOT ganhar duração prevista artificial.

#### Scenario: Alterar série, remarcar e cancelar
- **WHEN** uma série muda na faixa futura, uma ocorrência externa é movida para dentro do recorte e outra é cancelada
- **THEN** o passado conserva sua configuração, a remarcada entra uma vez no destino e a cancelada não soma previsão
- **AND** nenhuma alteração muda os instantes reais ou elimina referências históricas

#### Scenario: Preservar previsão executada e sobreposição
- **WHEN** uma ocorrência já executada e dois planejamentos distintos sobrepostos pertencem ao período
- **THEN** a previsão executada permanece e os dois planejamentos contribuem, com indicação factual de sobreposição quando houver
- **AND** Daily Tasks contribuem apenas para dias planejados

### Requirement: Comparar execução com previsão aplicável transcorrida
O sistema SHALL mostrar previsão total do período e, em período atual, previsão até o instante da consulta. A diferença principal SHALL ser real finalizado menos previsão transcorrida; no passado, menos previsão total. Uma atividade SHALL ser comparável se tiver duração prevista positiva no período completo, incluindo execução espontânea no seu real. Sem previsão aplicável ou em período futuro, diferença SHALL ser não aplicável.

#### Scenario: Consultar período em andamento
- **WHEN** às 10:30 há bloco 10:00–11:00, outro futuro 14:00–15:00 e 20min reais finalizados da atividade
- **THEN** exibe previsão total 2h, transcorrida 30min e diferença −10min
- **AND** o tempo futuro não entra como desvio; se toda a previsão ainda for futura, previsão transcorrida é zero e a comparação usa somente o real finalizado

#### Scenario: Execução espontânea e previsão ausente
- **WHEN** uma atividade tem previsão 4h e real finalizado 5h, sendo 1h espontânea, em período passado
- **THEN** a diferença é +1h; outra atividade sem previsão mostra real e diferença não aplicável
- **AND** cancelar toda a previsão torna a diferença não aplicável sem apagar o real

### Requirement: Explicitar a base comparável dos agrupamentos
O sistema SHALL somar todo o real nos totais por categoria, continuidade e período. A diferença SHALL agregar somente atividades individualmente comparáveis, exibindo real comparável, previsão usada, real sem previsão e quantidade de atividades comparáveis. Ausência de comparáveis SHALL produzir diferença não aplicável. Comparabilidade MUST ser determinada antes da agregação.

#### Scenario: Categoria e continuidade com base mista
- **WHEN** A tem real 5h e previsão 4h e B tem real 2h sem previsão, em período passado
- **THEN** o agrupamento mostra real total 7h, real comparável 5h, previsão usada 4h, real sem previsão 2h e diferença +1h
- **AND** relacionar A e B não torna os 2h de B comparáveis à previsão de A

### Requirement: Consolidar por identidade e classificação atual
O sistema SHALL agrupar macro por categoria atual e micro por identidade da atividade, incluindo Completed. SHALL oferecer continuidade como consulta alternativa da família conectada por referências explícitas de origem, com ancestrais e ramificações, cada membro uma vez. Nomes iguais MUST NOT unir atividades. Continuidade entre categorias SHALL identificar a categoria de cada membro sem realocar fatos ou duplicar totais macro.

#### Scenario: Nome igual sem origem e cadeia ramificada
- **WHEN** A origina B e C e outra atividade independente também se chama A
- **THEN** a continuidade de qualquer membro contém A, B e C uma vez, sem incluir a homônima
- **AND** o subtotal de continuidade não é acrescido novamente ao total do período ou às categorias

#### Scenario: Reclassificar, corrigir, excluir ou concluir
- **WHEN** mudam categoria/critério, apontamento ou estado de uma atividade na base vigente
- **THEN** a próxima projeção reflete correção/exclusão e classificação atual, preserva histórico finalizado de Completed e respeita períodos de conclusão na previsão
- **AND** relacionar cadastros não funde identidades nem altera os fatos originais

### Requirement: Apresentar Frequency sem metas de cumprimento
O sistema SHALL destacar duração para Duration e apontamentos iniciados/dias realizados para Frequency, mantendo os demais indicadores aplicáveis consultáveis. SHALL exibir dias planejados distintos: por interseção positiva dos blocos no fuso da consulta e por data civil original das Daily Tasks, sem convertê-las em intervalos. Sem planejamento aplicável SHALL indicar não aplicável. Não SHALL calcular metas, notas ou percentuais de cumprimento.

#### Scenario: Frequency com vários planos no mesmo dia
- **WHEN** uma atividade Frequency possui duas ocorrências no mesmo dia e outra em dia distinto
- **THEN** apresenta dois dias planejados, independentemente da quantidade de ocorrências, além de real, média e participação aplicáveis
- **AND** datas das Daily Tasks continuam civis no fuso de origem, com contexto explícito; blocos que cruzam meia-noite podem atingir dois dias

### Requirement: Exibir números neutros e estados incompletos honestos
O sistema SHALL calcular com milissegundos sem arredondamento intermediário, formatar durações no segundo mais próximo e percentuais com uma casa decimal, sem forçar soma visual de 100%. SHALL distinguir zero, não aplicável e previsão incompleta, sem associar sinais a sucesso/falha. Previsão inválida SHALL preservar o real e bloquear diferença completa no agrupamento afetado, identificando subtotais válidos.

#### Scenario: Arredondar somente na apresentação
- **WHEN** três parcelas têm 20,4s cada e participações exatas de um terço
- **THEN** o total é calculado com 61,2s e exibido como 1min01s, enquanto as participações aparecem 33,3% cada
- **AND** a duração positiva inferior a um segundo é indicada como menor que 1s e diferença arredondada a zero não recebe sinal enganoso

#### Scenario: Previsão não reconstruível e vazio
- **WHEN** há ocorrência sem intervalo positivo por ajuste de fuso, ou um período sem fatos nem planos
- **THEN** a primeira condição sinaliza previsão incompleta, mostra real válido e não apresenta diferença integral como aprovada; a segunda mostra estado vazio e orientações sem criar dados

### Requirement: Consultar dados privados sem persistir projeções
O sistema SHALL derivar relatórios da base utilizável da conta validada, sem criar registros, fila, cache persistente de analytics ou escritas remotas por consulta/navegação. SHALL recalcular após mudanças de dados e remover resultados/seleções anteriores em logout ou troca. SHALL diferenciar base local, pendência, falha e conflito, sem afirmar confirmação remota indevida.

#### Scenario: Consultar offline ou durante sincronização
- **WHEN** a mesma conta dispõe de base local válida e consulta períodos/detalhes sem Drive ou com pendências
- **THEN** os resultados usam essa base e indicam seu estado; não há mutação ou escrita motivada pelo relatório
- **AND** sincronização de operações preexistentes pode continuar independentemente da consulta

#### Scenario: Falta de base ou conflito
- **WHEN** não há base utilizável ou há conflito de sincronização com cópia local válida
- **THEN** sem base orienta Sincronização sem fabricar relatório vazio; com conflito identifica a visão como cópia local não reconciliada
- **AND** documento incompatível não produz totais aparentemente completos nem resolução automática

#### Scenario: Trocar identidade durante a consulta
- **WHEN** o usuário sai, expira a sessão ou troca de A para B com cálculo pendente
- **THEN** resultados e seleções de A desaparecem e nenhuma resposta tardia os exibe em B

### Requirement: Oferecer relatórios responsivos e acessíveis
O sistema SHALL apresentar resumo do período, distribuição por categoria e detalhamento por atividade/continuidade nos temas claro/escuro. SHALL oferecer controles rotulados, foco visível, teclado/toque e texto equivalente às visualizações. Lista detalhada SHALL paginar 20 itens sem alterar os totais calculados antes da paginação. Não SHALL depender de cor ou gesto nem causar overflow horizontal da página.

#### Scenario: Explorar macro e micro em computador ou celular
- **WHEN** o usuário escolhe período/categoria/atividade e abre continuidade por teclado ou toque
- **THEN** encontra valores, amostra da média, base comparável, estados não aplicáveis e retorno ao contexto com foco coerente
- **AND** com 21 atividades a paginação mostra 20 e uma, preservando o denominador global e os totais; mudar período/seleção retorna à primeira página
