# Calendário do Time Tracker — 1.5.1

Contrato da [change Calendar Interface](../openspec/changes/archive/2026-12-29-add-time-tracker-calendar-interface/proposal.md), [issue #17](https://github.com/jcntck/jcntck.github.io/issues/17). A publicação 1.4.1, o arquivo administrativo e as pendências estão no [relatório de entrega](releases/1.4.1.md). Requisitos vigentes: [time-tracker-calendar](../openspec/specs/time-tracker-calendar/spec.md). Publicação e arquivo não equivalem a homologação funcional.

Extensão 1.5.1: [Time Tracking](time-tracker-tracking-contract.md) integra fatos preenchidos e execução ativa/parcial à previsão tracejada. Fatos mantêm identidade única em fragmentos por dia/DST, abrem seu formulário de correção e não aceitam gestos de planejamento. Uma execução substitui visualmente apenas a ocorrência com a mesma referência completa (scheduleId/ruleId/nominalDate), inclusive quando executada fora da janela. Não há duas metades fixas Previsto/Real. A previsão histórica continua salva e disponível em Planejamentos/análise; outras ocorrências permanecem tracejadas. Intervalos independentes só dividem largura se tiverem interseção positiva. Vários apontamentos mantêm a previsão substituída; excluir o último restaura sua exibição. Espontâneos não ocultam previsão. Daily Task continua sem duração prevista: o vínculo retira a tarefa prevista da faixa superior e seus apontamentos horários aparecem na grade, quando dentro da janela.

Resumo de execução antes dos controles mostra atividade, início e parcial, com Finalizar/Corrigir mesmo em outra semana. Clock/visibilitychange só recalculam apresentação, sem fim inferido, escrita, polling remoto ou reposicionamento de scroll. Blocos e tarefas oferecem iniciar por formulário da ocorrência; início explícito fora da previsão é permitido. A passagem do editor de planejamento para execução fecha o diálogo anterior sem salvar previsão. Calendário continua entrada padrão; consulta alternativa dos fatos fica em Apontamentos. A homologação da 1.4.1 foi confirmada pelo titular na autorização de aplicação da #18; não representa aceite da nova entrega.

## Consulta e navegação

Calendário é a entrada privada padrão de Time Tracker em `/#/time-tracker/calendar`. As quatro seções anteriores permanecem disponíveis, incluindo Planejamentos para gerenciar séries e consultar cancelamentos.

Com pelo menos 840px de largura útil, o calendário mostra segunda a domingo com grade civil de 00:00 a 24:00. Abaixo desse limite mostra um dia e seletor semanal. A largura útil considera a sidebar; o breakpoint do shell permanece independente. A data selecionada é preservada ao mudar de layout. Controles anterior/próximo mudam semana ou dia; o seletor móvel também permite mudar a semana. Hoje retorna à data atual e aproxima a grade da hora atual menos uma hora. Relógio, sincronização e consulta não deslocam a rolagem espontaneamente. O navegador controla a rolagem; o evento só guarda a posição em ref, sem renderização/escrita de retorno. A grade restaura a posição ao remontar por mudança de base/período/layout; Hoje é o comando explícito de reposicionamento.

A página ocupa toda a largura útil do shell. Cartões com agora, próxima previsão e estado do Drive ficam acima dos controles, com destaque próprio. Ações usam cores dos tokens existentes, foco e alvos de toque; telas pequenas reorganizam cartões e botões sem overflow.

Daily Tasks ficam acima da grade, na data civil de origem e com indicação de seu fuso, sem intervalo ou duração fictícios. Blocos previstos têm borda tracejada. A entrega 1.4.1 continha somente previsão. Em 1.5.0, apontamentos reais acrescentam preenchimento/check-in/out conforme a extensão acima; Quick Actions e relatórios continuam fora do escopo.

A próxima previsão ignora ocorrências já vinculadas a execução e é o Time Block válido com menor início futuro, com desempate estável por referência. A busca independe da semana aberta e tem horizonte explícito de 366 dias. Daily Tasks não recebem ordem horária artificial; um bloco em andamento não é anunciado como execução real. O resultado é mantido em cache até seu início, mudança de dia/base/zona ou retorno da aba. Sem candidato, a mensagem explicita o horizonte consultado.

## Horários, identidade e fuso

A grade usa internamente o fuso do dispositivo; não mostra o identificador técnico no cabeçalho. Datas e horários são apresentados em pt-BR; nomes de fuso são legíveis, com “Horário de Brasília” para São Paulo. O editor compartilhado usa select de fusos válidos, preservando o identificador da zona já salva. Detalhes e editor conservam data, horários e fuso originais. Mudança de fuso do dispositivo só altera a apresentação. Time Blocks são posicionados por seus instantes absolutos; tarefas são agrupadas por data de origem mesmo entre fusos distantes.

Um bloco que cruza meia-noite tem fragmentos nos dias interceptados; todos abrem a mesma ocorrência. Setas e rótulos indicam continuação; apenas bordas reais admitem resize. Intervalos adjacentes não conflitam. Sobreposições positivas são distribuídas em faixas e recebem aviso textual sem impedir confirmação ou deslocar outro planejamento.

A grade civil conserva 24 horas nos dias com DST: salto recebe hachura e repetição tem subfaixas por offset. Fragmentos nas transições permanecem monotônicos e vinculados à mesma referência. Os detalhes mostram intervalo completo, offsets e duração absoluta. Gestos são desabilitados na coluna com transição e o formulário aplica a resolução já aprovada em Scheduling. Ocorrência inválida recebe indicação para correção, sem inventar duração.

## Criar, editar e confirmar

Novo planejamento funciona por teclado e toque e usa somente atividades cadastradas Active. Adicionar tarefa filtra Daily Task e recebe a data; seleção horária filtra Time Block. Não há cadastro inline. Modalidade/flexibilidade são herdadas da atividade.

No desktop, clique/arraste em área vazia seleciona intervalo de pelo menos 15 minutos; arraste inverso é normalizado. Movimento encaixa o novo início em 15 minutos e preserva duração absoluta. Resize encaixa apenas a borda manipulada, conservando os minutos exatos da outra. Exemplo: 09:07–10:13 movido para 10:00 propõe 10:00–11:06. O formulário sempre permite precisão de minuto. Fim anterior ao início indica dia seguinte; iguais são inválidos.

Soltar o ponteiro abre formulário com proposta, sem gravar. Escape, perda de captura, navegação, mudança de layout/base/zona/identidade descartam o gesto. Intervalo incompatível com a regra de Scheduling exige ajuste por formulário. Clique no bloco desktop mostra detalhes; double click abre uma única edição. Toque abre o editor diretamente. Os blocos e tarefas têm nomes completos e são acionáveis por teclado; detalhes e editor oferecem as ações sem exigir gestos ou hover. A lista expansível de ações foi retirada por solicitação do titular; Planejamentos conserva a consulta alternativa.

O editor é compartilhado com Planejamentos. Edição de recorrência exige escopo explícito: somente esta; esta e futuras; todas as planejadas aplicáveis. Revisão mostra corte, configuração e exceções preservadas; quinzenal/mensal pedem revisar âncora/dia. Cancelar ocorrência é individual e exige confirmação contextual; cancelamentos continuam em Planejamentos. Encerrar série continua disponível nessa área.

Somente Confirmar alteração chama o comando de gravação. Antes disso, o candidato está em memória. Cancelar não altera registros, snapshots ou outbox. Baseline usa identidade do documento e registros: mudança real exige recarregar/revisar explicitamente o rascunho, enquanto confirmação de metadados apenas não invalida base equivalente. Dupla confirmação é bloqueada durante salvamento. Erro local não confirma sucesso nem deixa alteração parcial.

## Acesso, estados e sincronização

Formulários têm nomes, foco inicial e de retorno, Escape, Tab contido e erros associados à configuração. Controles móveis têm alvos de 44px; nomes completos nos botões, detalhes/editor e a consulta em Planejamentos mantêm acesso a blocos curtos/estreitos e leitores de tela. Tema e foco usam os tokens existentes; cor não é a única indicação de conflito, seleção ou horário.

Sem base, a página orienta Sincronização e não cria documento. Com base local, salva sem autorização Drive e informa pendência; confirmação remota é distinta do salvamento local. Erro/conflito impede as ações aplicáveis sem descartar a leitura utilizável. Logout ou troca de conta remove conteúdo e rascunhos antigos.

Consultas reutilizam o motor da #16 em janelas finitas, sem materializar ocorrências ou criar operações. A ativação do módulo pode retomar pendências anteriores conforme o contrato local-first; isso não é escrita causada por renderização. Não há novo schema, armazenamento paralelo, consentimento automático, polling remoto ou envio da fila manual de outros módulos. Valem os contratos de [planejamento](time-tracker-scheduling-contract.md) e [armazenamento](time-tracker-storage-contract.md).

Voltar ao [índice](README.md).
