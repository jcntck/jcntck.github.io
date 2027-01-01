# time-tracker-calendar Specification

## Purpose

Permitir consultar e reorganizar visualmente o planejamento do Time Tracker em computador e celular, preservando identidade, histórico e confirmação explícita das operações existentes.

## Requirements

### Requirement: Consultar semana ou dia com navegação temporal
O sistema SHALL apresentar semana de segunda a domingo e grade civil de 00:00 a 24:00 no desktop, e dia selecionado com seletor semanal no celular. SHALL ocupar toda a largura útil disponível no shell, sem teto fixo específico do módulo. SHALL oferecer períodos anterior/próximo, seleção de data e Hoje, preservando a data selecionada na mudança de layout e sem rolagem horizontal da página.

#### Scenario: Abrir no desktop
- **WHEN** o usuário abre o calendário em largura de desktop
- **THEN** vê sete dias, segunda a domingo, cabeçalhos com datas e 24 horas disponíveis por rolagem
- **AND** a primeira abertura posiciona a grade perto da hora atual, sem esconder a possibilidade de consultar o restante do dia

#### Scenario: Abrir ou redimensionar para celular
- **WHEN** o calendário abre no celular ou muda de layout durante a consulta
- **THEN** mostra um dia e os sete seletores de dia da semana, com estado selecionado e alvos utilizáveis por toque
- **AND** preserva a data selecionada, sem converter a navegação em operação de planejamento

#### Scenario: Navegar entre meses e anos
- **WHEN** o usuário avança ou retrocede uma semana no desktop ou um dia no celular, escolhe uma data ou aciona Hoje
- **THEN** as datas e ocorrências correspondem ao novo período, inclusive nas fronteiras de mês/ano
- **AND** Hoje retorna à data atual no fuso exibido e aproxima a rolagem do horário atual

### Requirement: Projetar a consulta sem alterar planejamento
O sistema SHALL consultar o planejamento vigente somente em janelas finitas, reutilizando regras, exceções e identidades da capacidade de Scheduling. Abrir, navegar, atualizar o relógio, redimensionar ou consultar detalhes MUST NOT materializar ocorrências, alterar registros ou enfileirar escritas de negócio.

#### Scenario: Repetir consultas com recorrência e remarcação
- **WHEN** o usuário navega repetidamente em série aberta com exceção movida de fora para dentro do período
- **THEN** vê a ocorrência remarcada uma vez, com a referência original, e nenhuma cópia no horário substituído
- **AND** registros, snapshots, operações e escritas remotas não aumentam por causa da consulta

#### Scenario: Retomar pendência existente
- **WHEN** o módulo é ativado com alterações locais previamente pendentes e autorização válida
- **THEN** a sincronização existente pode retomá-las conforme seu contrato
- **AND** a renderização do calendário não cria uma nova intenção de gravação

### Requirement: Identificar agora e próxima atividade prevista
O sistema SHALL destacar Hoje e desenhar a linha da hora atual somente no dia correspondente quando visível. SHALL indicar o próximo Time Block por início futuro, com data, horário e horizonte consultado de até 366 dias, independentemente da semana aberta. Daily Tasks SHALL permanecer sem ordem horária artificial.

#### Scenario: Atualizar relógio e atravessar meia-noite
- **WHEN** a hora muda, a aba retorna à visibilidade ou o relógio atravessa meia-noite
- **THEN** o indicador e a data atual são recalculados sem salvar dados, mover a seleção ou reposicionar a rolagem espontaneamente
- **AND** a linha não aparece em uma semana que não contém Hoje

#### Scenario: Escolher a próxima previsão
- **WHEN** existem blocos futuros, sobrepostos ou empatados e tarefas sem horário
- **THEN** a interface indica o menor início futuro válido, com desempate estável, sem apresentar bloco em andamento como execução real
- **AND** exclui cancelamentos e ocorrências inválidas; sem bloco nos 366 dias, informa esse limite sem afirmar ausência definitiva de planejamento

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

### Requirement: Representar intervalos e sobreposições sem perder acesso
O sistema SHALL posicionar Time Blocks por seus instantes no fuso exibido, preservando horários e fuso originais nos detalhes. SHALL indicar continuação entre dias e distribuir blocos sobrepostos em faixas acessíveis, com aviso não bloqueante. Interseção positiva indica conflito; adjacência e Daily Tasks não indicam conflito.

#### Scenario: Cruzar meia-noite e limite semanal
- **WHEN** um bloco vai de domingo 23:00 a segunda 01:00
- **THEN** a parte visível em cada período indica continuação e o intervalo completo com dia seguinte nos detalhes
- **AND** todos os segmentos abrem a mesma ocorrência, sem duplicar identidade ou permitir resize de uma borda cortada

#### Scenario: Exibir sobreposição e adjacência
- **WHEN** três blocos se sobrepõem e outro começa exatamente ao fim do grupo
- **THEN** os três permanecem identificáveis e acionáveis, com aviso de sobreposição que permite salvar
- **AND** a adjacência não gera aviso e nenhum bloco é movido ou cancelado automaticamente

#### Scenario: Exibir transição de fuso
- **WHEN** um dia contém salto ou repetição do horário civil, ou uma ocorrência não resolve para intervalo positivo
- **THEN** a interface identifica ajuste/offset e o intervalo inequívoco, mantendo uma alternativa textual acessível
- **AND** a ocorrência inválida fica sinalizada para correção, sem inventar posição/duração nem habilitar gesto ambíguo

### Requirement: Criar planejamento com intervalo proposto
O sistema SHALL permitir no desktop selecionar área vazia por clique/arraste em passos de 15 minutos e abrir formulário preenchido sem gravar. SHALL oferecer Nova atividade planejada por formulário em teclado/toque e ação de tarefa diária por dia. Somente atividades existentes Active e de modalidade compatível SHALL poder ser escolhidas.

#### Scenario: Selecionar intervalo no desktop
- **WHEN** o usuário seleciona 09:00–10:15 numa coluna diária ou arrasta em sentido inverso
- **THEN** vê prévia ordenada e formulário com a data e o intervalo em passos de 15 minutos
- **AND** nenhum dado é salvo até revisar e confirmar; cancelar deixa registros e fila intactos

#### Scenario: Criar sem arrastar
- **WHEN** o usuário usa Novo planejamento pelo teclado/celular ou Adicionar tarefa no dia
- **THEN** escolhe atividade cadastrada compatível e informa data/horário quando Time Block ou só data quando Daily Task
- **AND** sem atividade elegível recebe orientação para o cadastro existente, sem criar atividade inline ou demonstrativa

### Requirement: Consultar e editar por formulário com precisão de minuto
O sistema SHALL abrir detalhes e ações ao clicar no bloco desktop, e o mesmo formulário de edição ao dar double click ou tocar no celular. SHALL oferecer botões equivalentes para teclado, aceitar horários em minutos e preservar essa precisão ao consultar ou salvar sem gestos. A interação MUST NOT abrir formulários concorrentes.

#### Scenario: Clique e double click no mesmo bloco
- **WHEN** ocorre clique simples ou double click no desktop
- **THEN** o primeiro oferece detalhes com Editar/Cancelar ocorrência e o segundo abre somente uma edição com a ocorrência correta
- **AND** a grade não interpreta esses eventos como criação de outro planejamento

#### Scenario: Editar por minuto e toque
- **WHEN** o usuário abre pelo celular ou aciona Editar pelo teclado e informa 09:07–10:13
- **THEN** o formulário aceita os minutos, usa a mesma revisão de planejamento e preserva a precisão após salvar/reabrir
- **AND** não exige arraste, resize ou double click para completar a ação

### Requirement: Confirmar propostas de movimento e resize
O sistema SHALL oferecer movimento e resize de Time Blocks no desktop em passos de 15 minutos, mantendo a proposta apenas em memória até confirmação pelo formulário compartilhado. Escape, cancelamento, perda de captura ou interrupção SHALL descartar a proposta. Gestos inválidos ou ambíguos SHALL orientar edição por formulário.

#### Scenario: Mover ou redimensionar antes de salvar
- **WHEN** o usuário move um bloco para outro dia ou altera sua borda real
- **THEN** vê intervalo proposto em passos de 15 minutos e formulário preenchido para revisar, ajustar por minuto e confirmar
- **AND** o bloco persistido e a fila permanecem intactos enquanto a proposta não for confirmada

#### Scenario: Interromper gesto ou cancelar revisão
- **WHEN** o usuário pressiona Escape, perde captura, navega de período, muda de layout/conta ou cancela o formulário
- **THEN** a proposta é descartada e o planejamento original permanece
- **AND** uma proposta de conta anterior nunca reaparece nem é confirmada na nova conta

### Requirement: Reutilizar escopos e confirmação histórica
O sistema SHALL aplicar as operações de Scheduling ao confirmar alterações: somente esta, esta e futuras ou todas as planejadas aplicáveis para séries, com corte e exceções preservadas explícitos. Cancelar ocorrência SHALL exigir confirmação contextual e manter histórico. Mudança dos registros durante edição SHALL exigir nova revisão antes de salvar.

#### Scenario: Confirmar edição de série
- **WHEN** o formulário veio de edição, movimento ou resize de ocorrência recorrente
- **THEN** exige escolha explícita de escopo, apresenta corte e consequências e conserva a referência de origem
- **AND** exceções e fatos históricos são preservados conforme #16; cancelar a revisão não grava

#### Scenario: Cancelar ocorrência e consultar histórico
- **WHEN** o usuário confirma cancelamento de uma ocorrência e recarrega
- **THEN** ela sai da previsão e da próxima atividade, mantendo cancelamento consultável em Planejamentos
- **AND** as demais ocorrências da série permanecem; desistir da confirmação não altera nenhuma delas

#### Scenario: Receber dados alterados durante formulário
- **WHEN** outra aba ou sincronização altera os registros da base aberta no formulário
- **THEN** a confirmação impede sobrescrita silenciosa e solicita revisão com dados atuais, preservando o rascunho apenas na mesma conta
- **AND** mudança apenas de confirmação/metadados remotos não invalida registros ainda equivalentes

### Requirement: Oferecer operação acessível e estados locais honestos
O sistema SHALL manter temas claro/escuro, foco visível, nomes acessíveis, navegação por teclado, controles de toque e alternativa por formulário a todo gesto. SHALL informar base ausente, carregamento, período vazio, erro, pendência e conflito, distinguindo salvamento local de confirmação remota e preservando isolamento de conta.

#### Scenario: Operar sem mouse nos dois temas
- **WHEN** o usuário navega, cria, edita e cancela usando teclado ou toque
- **THEN** alcança as ações, compreende datas/intervalos, encontra erros associados aos campos e retorna ao acionador ao fechar
- **AND** a informação não depende só de cor, hover ou linhas visuais; blocos e tarefas permitem acesso aos detalhes/editor por teclado, com consulta alternativa em Planejamentos e sem lista cronológica adicional visível

#### Scenario: Abrir sem base e salvar sem Drive
- **WHEN** o calendário não possui base utilizável ou há base inicializada sem conexão Drive
- **THEN** na primeira situação orienta Sincronização sem criar dados; na segunda permite salvar localmente e mostra a pendência real
- **AND** recarregar preserva alterações confirmadas e reconectar retoma o fluxo existente, sem afetar Mangás

#### Scenario: Falhar ou trocar de conta
- **WHEN** a gravação local falha, surge conflito ou a identidade muda com formulário aberto
- **THEN** não há confirmação falsa ou alteração parcial, conflito bloqueia novas confirmações e dados/rascunhos da conta anterior deixam de aparecer
- **AND** operações de consulta e edição do calendário não enviam a fila manual de outros módulos

### Requirement: Selecionar fuso e apresentar ações responsivas
O sistema SHALL usar select no fuso de referência do editor compartilhado, com opções válidas de nomes legíveis e identificadores exatos preservados. SHALL diferenciar visualmente ações principais e destrutivas pelos tokens dos temas, conservando textos, foco e operação por toque, sem exigir digitação de fusos.

#### Scenario: Escolher fuso pelos dois pontos de entrada
- **WHEN** o usuário cria ou edita pelo Calendário ou Planejamentos
- **THEN** seleciona o fuso em lista, inclusive Horário de Brasília, UTC ou a zona já salva
- **AND** revisão e consulta mostram datas/horas localizadas sem alterar dia civil, instante ou identificador persistido

#### Scenario: Consultar resumo e ações em telas distintas
- **WHEN** o usuário abre o módulo em tela ampla, celular ou com zoom
- **THEN** a página usa a largura útil, os resumos antecedem os controles e ações preservam alvos/foco e quebra de linhas
- **AND** não há lista extra de ações; os botões das ocorrências e os formulários continuam operáveis

### Requirement: Destacar informações antes dos controles
O sistema SHALL apresentar agora, próxima atividade e armazenamento/Drive acima dos controles, em cartões destacados. Datas e horários SHALL usar pt-BR e nomes legíveis de fuso quando necessários.

#### Scenario: Ler informações localizadas sem identificador técnico
- **WHEN** o usuário consulta o resumo, detalhes ou revisão de planejamento no fuso de São Paulo
- **THEN** vê datas e horários localizados e “Horário de Brasília” quando o fuso é apresentado
- **AND** não vê o identificador técnico no cabeçalho ou no texto das opções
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
O calendário SHALL apresentar no painel de ações rápidas abaixo do calendário a atividade em execução, início e duração parcial, mesmo quando o intervalo está fora da janela consultada. SHALL oferecer finalizar/corrigir e acesso aos apontamentos, com comandos rápidos e acesso aos formulários detalhados. Atualização de relógio SHALL somente recalcular a apresentação, sem persistir término, rolar espontaneamente ou iniciar sincronização periódica.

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
