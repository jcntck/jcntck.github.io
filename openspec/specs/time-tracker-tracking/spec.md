# time-tracker-tracking Specification

## Purpose

Registrar, recuperar e corrigir intervalos reais de dedicação exclusiva, preservando identidade, histórico e vínculos opcionais com o planejamento, com confirmação local e remota distinguíveis.

## Requirements

### Requirement: Iniciar e encerrar execução explicitamente
O sistema SHALL permitir check-in de atividade existente Active e check-out explícito do apontamento aberto, usando o instante atual por padrão e permitindo ajuste retrospectivo. SHALL manter no máximo um apontamento aberto. Outro check-in, inclusive da mesma atividade, MUST ser impedido e identificar a execução a finalizar, sem troca automática.

#### Scenario: Iniciar e finalizar nos horários atuais
- **WHEN** o usuário confirma início sem outra execução aberta e depois confirma encerramento
- **THEN** um único apontamento recebe início e fim reais, com identidade estável e duração calculada
- **AND** o horário padrão é capturado na confirmação quando o usuário não editou o campo

#### Scenario: Outra execução aberta ou clique repetido
- **WHEN** há apontamento aberto e o usuário tenta outro check-in, ou confirma repetidamente a mesma ação
- **THEN** nenhum segundo apontamento é criado e a atividade aberta é indicada
- **AND** nenhuma execução anterior é finalizada nem substituída automaticamente

### Requirement: Validar intervalos reais exclusivos
O sistema SHALL persistir instantes reais em UTC e término nulo somente para execução aberta. Nos comandos, início e fim MUST ser não futuros e fim informado MUST ser posterior ao início. Intervalos reais SHALL usar início inclusivo e fim exclusivo; interseção positiva MUST bloquear a mudança e identificar o conflito. Planejamento sobreposto não impede execução válida.

#### Scenario: Rejeitar futuro ou intervalo não positivo
- **WHEN** o usuário informa início ou fim futuro, data inválida ou término menor ou igual ao início
- **THEN** o comando é rejeitado antes de salvar e os campos inválidos são identificados
- **AND** estado anterior e pendências permanecem intactos

#### Scenario: Distinguir sobreposição e adjacência
- **WHEN** o intervalo proposto intersecta outro apontamento, inclusive aberto ou fora do período visível
- **THEN** a operação informa atividade e limites conflitantes e preserva o rascunho na mesma conta
- **AND** dois intervalos que apenas compartilham a borda são válidos; a edição não conflita consigo mesma

### Requirement: Resolver entrada factual no fuso escolhido
O sistema SHALL apresentar datas/horas reais no fuso selecionado sem reescrever UTC já salvo. Entrada retrospectiva SHALL rejeitar horário civil inexistente e exigir escolha explícita do offset quando repetido. Abrir e salvar sem modificar os horários MUST preservar a precisão original, inclusive segundos e milissegundos não exibidos nos campos de minuto.

#### Scenario: Salto e repetição de horário
- **WHEN** o usuário informa 02:30 em 14/03/2027 ou 01:30 em 07/11/2027 em America/New_York
- **THEN** o horário inexistente é rejeitado e o repetido oferece seus dois offsets com instantes distintos
- **AND** nenhum ajuste silencioso fabrica um instante real

#### Scenario: Trocar fuso e consultar sem editar
- **WHEN** o mesmo apontamento é aberto em outro fuso e salvo sem mudança
- **THEN** seus instantes e precisão permanecem iguais e nenhuma operação é enfileirada

### Requirement: Associar ocorrência por identidade e contexto
O sistema SHALL aceitar referência explícita válida da mesma atividade. Sem seleção explícita, candidatas SHALL ser Time Blocks contendo o check-in ou Daily Tasks da data do check-in no fuso do planejamento, excluindo canceladas e inválidas. Uma candidata SHALL ser vinculada; nenhuma SHALL resultar em espontâneo; várias SHALL exigir seleção ou espontâneo antes de gravar.

#### Scenario: Resolver zero ou uma candidata
- **WHEN** a atividade possui zero ou uma ocorrência candidata no instante de início escolhido
- **THEN** o formulário informa espontâneo ou o vínculo automático correspondente
- **AND** usa início inclusivo e fim exclusivo dos Time Blocks e data no fuso de cada Daily Task, inclusive remarcações

#### Scenario: Resolver ambiguidade
- **WHEN** duas séries da mesma atividade oferecem ocorrências candidatas
- **THEN** o usuário escolhe uma ou espontâneo e nenhuma alteração ocorre antes da escolha e confirmação
- **AND** candidatos são recalculados se o início ou os registros da base mudarem antes de salvar

#### Scenario: Selecionar ocorrência fora do horário previsto
- **WHEN** o usuário inicia por ocorrência válida explicitamente selecionada, antes ou depois de seu intervalo previsto
- **THEN** o vínculo explícito é preservado sem deslocar a previsão nem copiar seus horários para o fato
- **AND** cancelamento posterior do planejamento não apaga apontamento ou referência histórica

### Requirement: Retomar sem duplicar atividade ou ocorrência
O sistema SHALL permitir vários apontamentos independentes para a mesma atividade e ocorrência. Retomar SHALL criar nova identidade de apontamento sem modificar os anteriores, respeitando exclusividade, estado Active e vínculo explícito. Mudanças posteriores no planejamento MUST NOT alterar os instantes reais.

#### Scenario: Interromper e retomar
- **WHEN** um apontamento termina e a mesma ocorrência é iniciada novamente
- **THEN** existem dois apontamentos com identidades distintas, uma atividade e a mesma referência de ocorrência
- **AND** editar ou cancelar o planejamento não duplica, move ou exclui esses fatos

### Requirement: Recuperar execução aberta sem término inferido
O sistema SHALL manter apontamento aberto até check-out, correção com fim ou exclusão explícita. SHALL recuperar identidade e início do estado local após reload e do remoto confirmado no uso sequencial entre dispositivos. Meia-noite, fim da previsão, fechamento da aplicação e passagem de tempo MUST NOT gravar check-out nem duração parcial persistida.

#### Scenario: Cruzar dias e exceder a previsão
- **WHEN** uma execução permanece aberta durante meia-noite, fim de semana ou fim do horário planejado e a aplicação é recarregada
- **THEN** o mesmo apontamento permanece aberto e pode ser finalizado explicitamente
- **AND** a duração parcial é apresentada como em andamento, sem alterar o registro

#### Scenario: Alternar sequencialmente dispositivos
- **WHEN** A confirma o check-in no Drive e B conecta a mesma conta e relê o documento antes de operar
- **THEN** B recupera a execução aberta e pode encerrá-la preservando sua identidade
- **AND** após confirmação e releitura A recupera o encerramento, sem promessa de exclusividade global offline

### Requirement: Corrigir e registrar retrospectivamente por formulário
O sistema SHALL oferecer intervalo retrospectivo fechado e correção explícita do início/fim de apontamento existente, com atividade e vínculo preservados na correção. SHALL validar o estado completo e a base revisada antes de confirmar. Cancelamento, falha local ou conflito MUST preservar dados anteriores; registro equivalente MUST NOT criar escrita.

#### Scenario: Corrigir intervalo conflitante
- **WHEN** o usuário altera início/fim e o intervalo coincide parcialmente com outro registro
- **THEN** a confirmação é bloqueada com indicação do conflito e rascunho disponível para ajuste manual
- **AND** não há deslocamento, corte ou exclusão automática de outro apontamento

#### Scenario: Revisar base alterada
- **WHEN** outra aba ou sincronização muda os registros durante o formulário
- **THEN** salvar exige revisão sobre os dados atuais, preservando o rascunho somente na mesma conta
- **AND** atualização exclusiva de confirmação remota não invalida uma base de registros equivalente

### Requirement: Excluir apontamento mediante dupla confirmação
O sistema SHALL exigir duas confirmações explícitas contextualizadas antes de excluir apontamento aberto ou fechado. SHALL persistir identidade/revisão de exclusão e recuperação suficientes para impedir reintrodução por cópia antiga. Cancelar em qualquer etapa MUST NOT alterar dados ou fila; marcadores de exclusão MUST NOT ser removidos automaticamente.

#### Scenario: Confirmar ou desistir da exclusão
- **WHEN** o usuário solicita excluir um apontamento
- **THEN** revisa atividade, intervalo e efeito na execução ativa e precisa confirmar novamente antes de salvar
- **AND** somente a segunda confirmação grava a remoção; cancelar qualquer etapa ou falhar localmente preserva o apontamento

#### Scenario: Reencontrar versão antiga ou edição concorrente
- **WHEN** um dispositivo sincroniza cópia anterior à exclusão ou edição concorrente do mesmo apontamento
- **THEN** a exclusão confirmada não é revertida silenciosamente e uma divergência exige resolução manual conforme Storage
- **AND** versões e intenção de exclusão continuam recuperáveis, inclusive após reload ou resposta remota perdida

### Requirement: Preservar histórico de atividade concluída
O sistema SHALL impedir novos apontamentos de atividade Completed, inclusive retrospectivos e retomadas. SHALL permitir corrigir início/fim e excluir apontamentos fechados existentes sem reativar a atividade. Uma correção MUST NOT reabrir execução da atividade concluída, alterar sua identidade ou modificar planejamento histórico.

#### Scenario: Corrigir histórico sem reativar
- **WHEN** o usuário corrige ou exclui apontamento fechado de atividade Completed
- **THEN** a operação válida é salva mantendo a atividade concluída e seus períodos de conclusão
- **AND** novo check-in, nova entrada retrospectiva e reabertura continuam impedidos

### Requirement: Persistir comandos integralmente por conta
O sistema SHALL salvar apontamento e intenção de sincronização na mesma transação, com revisão esperada e isolamento de identidade conforme Storage. SHALL distinguir confirmação local/remota e permitir uso local sobre base inicializada sem Drive. Tentativas repetidas MUST NOT duplicar efeitos; logout ou troca MUST remover execução e formulários visíveis da identidade anterior.

#### Scenario: Falhar localmente ou perder conexão
- **WHEN** a transação local falha ou o Drive falha depois de um commit local bem-sucedido
- **THEN** a primeira situação mantém todo o estado anterior; a segunda conserva apontamento e pendência após reload
- **AND** somente confirmação comprovada é apresentada como gravação no Drive

#### Scenario: Trocar identidade ou repetir envio incerto
- **WHEN** a conta muda durante operação ou a resposta de envio se perde
- **THEN** o resultado antigo não aparece na nova conta e o envio incerto é conferido antes de repetir
- **AND** operações já reconhecidas não geram outro apontamento nem eliminam edições posteriores

### Requirement: Bloquear reconciliação de execução inválida
O sistema SHALL validar referências e todos os intervalos antes de publicar mescla ou resolução. Dois abertos, sobreposição real ou divergência no mesmo apontamento SHALL preservar cópias e bloquear novas alterações até resolução manual válida. Planejamentos sobrepostos e histórico fechado de atividade concluída SHALL continuar válidos. Relógios MUST NOT eleger versão vencedora.

#### Scenario: Concorrência entre dispositivos desconectados
- **WHEN** cópias válidas individualmente produzem dois abertos ou sobreposição ao serem unidas
- **THEN** nenhuma união inválida é publicada e as versões permanecem disponíveis para revisão em Sincronização
- **AND** adiar ou cancelar mantém o bloqueio e suas evidências após reload

#### Scenario: Confirmar resolução inválida ou válida
- **WHEN** o usuário escolhe versões incompatíveis, ou uma combinação íntegra incluindo exclusão confirmada quando necessária
- **THEN** a seleção inválida é rejeitada; a válida gera intenção durável com cópias de recuperação e nova conferência remota
- **AND** mudanças independentes são preservadas e não há ajuste automático de intervalos

### Requirement: Distribuir intervalos sem dividir fatos
O sistema SHALL conservar identidade única ao atravessar períodos. Duração fechada SHALL ser fim menos início; duração em período SHALL usar interseção positiva com seus limites no fuso de consulta. Contagem de apontamentos SHALL considerar check-in; dias distintos SHALL considerar duração positiva por dia. Abertos SHALL fornecer apenas duração parcial de execução, sem término factual ou indicador histórico consolidado.

#### Scenario: Cruzar meia-noite e bordas de período
- **WHEN** um apontamento fechado vai de 23:00 a 01:00 do dia seguinte sem transição de fuso
- **THEN** conserva um registro, duas horas totais, uma hora por dia e contagem de apontamento somente no dia inicial
- **AND** alcança dois dias distintos; terminar exatamente à meia-noite não soma o dia seguinte

#### Scenario: Consultar dia com transição de fuso
- **WHEN** o período é um dia civil com 23 ou 25 horas e há apontamento que o intersecta
- **THEN** a duração usa limites absolutos correspondentes, sem pressupor dias de 24 horas
- **AND** consulta e relógio não materializam relatórios, fragmentos ou término de apontamento aberto

### Requirement: Oferecer consulta e operação privadas acessíveis
O sistema SHALL oferecer Apontamentos em rota privada própria, com filtro por período de interseção e atividade, paginação de 20 registros e acesso ao aberto independentemente do período. SHALL oferecer iniciar, finalizar, registrar retroativo, corrigir e excluir por formulários em computador/celular, com temas, labels, foco e erros associados. Sem base utilizável SHALL orientar Sincronização sem criar dados.

#### Scenario: Consultar e operar com teclado ou toque
- **WHEN** o usuário consulta histórico e opera os formulários nos temas claro/escuro
- **THEN** alcança todas as ações, revisa datas/fuso/intervalo e retorna ao acionador ao fechar, sem depender de gesto ou cor
- **AND** paginação mostra 20 e um entre 21 resultados, filtro retorna à primeira página e o aberto permanece acessível

#### Scenario: Sessão ou armazenamento indisponível
- **WHEN** não há base, a identidade está sendo restaurada ou a sessão foi encerrada
- **THEN** o sistema apresenta o estado apropriado e não permite comandos nem exibe dados de outra conta
- **AND** não cria atividades ou apontamentos fictícios para preencher a tela
