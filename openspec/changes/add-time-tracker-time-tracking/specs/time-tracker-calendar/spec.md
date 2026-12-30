# Calendar Interface — Spec Delta

## MODIFIED Requirements

### Requirement: Separar tarefas diárias e estados de previsão
O sistema SHALL mostrar previsões ainda sem execução vinculada: Daily Tasks acima da grade na data/fuso de origem, sem duração artificial, e Time Blocks tracejados. Apontamentos reais SHALL substituir visualmente sua previsão correspondente, com preenchimento e rótulo próprio, preservando os dados planejados para consulta e análise, sem fabricar fatos.

#### Scenario: Mostrar tarefas e blocos existentes
- **WHEN** um dia tem tarefas diárias e blocos planejados sem execução vinculada
- **THEN** tarefas aparecem na região própria, blocos mostram atividade e intervalo tracejado e nenhum dado factual de execução é inferido
- **AND** conteúdos extensos continuam acessíveis por nomes completos, detalhes e editor, sem encobrir ações

#### Scenario: Consultar tarefa em outro fuso
- **WHEN** o dispositivo muda de fuso e uma tarefa sem execução vinculada possui data nominal 10/01 em outro fuso
- **THEN** ela permanece associada ao dia civil 10/01 com seu fuso indicado, sem virar bloco à meia-noite nem aparecer duplicada em dois dias

#### Scenario: Distinguir duração de tarefa e execução
- **WHEN** uma Daily Task é executada e recebe um ou vários apontamentos
- **THEN** sua previsão permanece nos dados sem duração artificial e os intervalos reais a substituem visualmente na grade
- **AND** o vínculo e a possibilidade de retomar permanecem acessíveis sem marcar a atividade como concluída automaticamente

## ADDED Requirements

### Requirement: Representar execução factual sem alterar previsão
O calendário SHALL mostrar apontamentos finalizados preenchidos, com atividade, intervalo e duração, e aberto como Em andamento com duração parcial até agora. SHALL permitir consultar e corrigir o fato pelo formulário de apontamentos, distinguindo essas ações de editar planejamento. Fragmentos por dia/fuso SHALL manter a mesma identidade e acesso, sem gestos de movimento ou resize de fatos.

#### Scenario: Confrontar previsão e fato
- **WHEN** um bloco previsto 09:00–10:00 possui execução real 09:15–10:20
- **THEN** o fato preenchido ocupa o lugar da previsão vinculada na grade, usando 09:15–10:20 e sua duração real
- **AND** a previsão 09:00–10:00 continua nos dados e em Planejamentos, sem segunda representação lado a lado na grade

#### Scenario: Consultar espontâneo e vários apontamentos
- **WHEN** há execução espontânea ou retomadas vinculadas à mesma ocorrência
- **THEN** cada apontamento possui representação própria e detalhes corretos, sem duplicar previsão nem atividade
- **AND** clicar/tocar ou usar teclado abre o fato correto; gestos de planejamento não modificam seus instantes

#### Scenario: Cruzar meia-noite e horário repetido
- **WHEN** um apontamento intersecta mais de um dia, semana ou mudança de offset
- **THEN** cada fragmento indica continuação e abre o mesmo apontamento com limites completos e offsets necessários
- **AND** a duração decorre dos instantes reais, sem duplicar registros ou interpretar repetição civil como execução simultânea

### Requirement: Manter execução ativa visível fora do período
O calendário SHALL apresentar acima dos controles a atividade em execução, início e duração parcial, mesmo quando o intervalo está fora da janela consultada. SHALL oferecer finalizar/corrigir e acesso aos apontamentos, com ações por formulário. Atualização de relógio SHALL somente recalcular a apresentação, sem persistir término, rolar espontaneamente ou iniciar sincronização periódica.

#### Scenario: Navegar enquanto há execução aberta
- **WHEN** o usuário consulta outra semana ou dia enquanto um apontamento permanece aberto
- **THEN** ainda identifica a atividade em andamento e pode finalizá-la sem voltar ao dia do início
- **AND** a grade mostra somente a interseção visível do trecho parcial e não desenha execução futura

#### Scenario: Atravessar fim previsto e retornar à aba
- **WHEN** o relógio ultrapassa o fim previsto ou a aplicação retorna à visibilidade depois de meia-noite
- **THEN** resumo e trecho parcial são recalculados mantendo execução aberta e rótulo Em andamento
- **AND** registros, fila e previsão permanecem iguais; nenhum check-out é inferido

#### Scenario: Operar por toque e teclado em ambos os temas
- **WHEN** o usuário consulta execução curta, título longo ou dia com fatos e planejamento próximos
- **THEN** alcança detalhes e ações por controles nomeados, com foco visível e sem depender apenas de cor, hover ou posição
- **AND** as interações e formulários de planejamento continuam disponíveis, sem lista cronológica extra no calendário

### Requirement: Substituir somente a previsão correspondente à execução
O calendário SHALL ocultar a previsão cuja referência completa está vinculada a apontamento não excluído, mesmo com execução em outra data ou fora da janela visível. SHALL conservar previsões independentes e fatos espontâneos. A exclusão do último apontamento vinculado SHALL devolver a previsão. MUST NOT reservar colunas fixas de previsto/real; só intervalos independentes sobrepostos compartilham faixas.

#### Scenario: Executar e retomar a mesma ocorrência
- **WHEN** uma ocorrência possui um ou vários apontamentos, abertos ou fechados
- **THEN** somente os fatos aparecem em seu lugar e a previsão vinculada não reaparece ao navegar em datas/fusos
- **AND** outras ocorrências da mesma atividade e seus dados planejados permanecem intactos

#### Scenario: Excluir ou registrar espontaneamente
- **WHEN** o usuário exclui o último apontamento vinculado ou cria fato espontâneo sem vínculo
- **THEN** no primeiro caso a previsão volta e no segundo nenhuma previsão independente é ocultada
- **AND** intervalos sem sobreposição usam a largura disponível, sem metades reservadas por tipo

### Requirement: Preservar rolagem nativa durante a consulta
O calendário SHALL permitir rolagem contínua sem reaplicar posições antigas por atualização de estado, relógio ou sincronização. SHALL restaurar posição ao recriar a grade e permitir reposicionamento explícito por Hoje. Rolagem de consulta MUST NOT criar operações de negócio.

#### Scenario: Rolar e atualizar o relógio
- **WHEN** o usuário rola a grade em qualquer sentido durante atualização de relógio ou confirmação remota
- **THEN** a rolagem segue a direção solicitada, sem escritas programáticas que disputem a entrada nativa
- **AND** a posição é preservada na atualização e Hoje continua permitindo o retorno explícito ao horário atual
