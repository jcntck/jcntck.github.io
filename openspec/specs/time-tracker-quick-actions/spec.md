# time-tracker-quick-actions Specification

## Purpose

Reduzir a fricção para registrar execução cotidiana por ações contextuais e favoritas manuais, preservando confirmação consciente, identidade das atividades e integridade local-first por conta.

## Requirements

### Requirement: Oferecer painel privado nas seções do Time Tracker
O sistema SHALL oferecer ações rápidas em Calendário, Apontamentos, Atividades, Categorias, Planejamentos e Sincronização, em computador e celular. Na seção Calendário SHALL posicionar o painel depois do calendário, também na ordem de teclado. SHALL preservar proteção de identidade e estado real de armazenamento. MUST NOT adicionar ações globais a outros módulos nem inicializar dados ou consentimento ao consultar o painel.

#### Scenario: Abrir qualquer seção com ou sem base
- **WHEN** o usuário autenticado abre uma seção do Time Tracker
- **THEN** encontra o painel e suas ações elegíveis sobre a base local disponível, mesmo sem Drive
- **AND** sem base utilizável encontra orientação de ativação/recuperação e comandos bloqueados, sem registros demonstrativos

#### Scenario: Navegar fora do módulo ou trocar conta
- **WHEN** o usuário sai do Time Tracker, faz logout, expira sessão ou muda a identidade
- **THEN** o painel não aparece nos outros módulos e nenhum dado, confirmação ou rascunho da conta anterior aparece na nova sessão
- **AND** pendências duráveis da conta anterior permanecem isoladas

### Requirement: Derivar ações contextuais de fatos e planejamento
O sistema SHALL mostrar execução atual, Time Blocks vigentes contendo agora, próxima previsão elegível e Daily Tasks de hoje ainda não atendidas. SHALL excluir atividades Completed/excluídas e ocorrências canceladas/inválidas. Consultas SHALL preservar referências e não gerar escritas, inferir checkout ou replanejar conflitos.

#### Scenario: Previsões atuais sobrepostas e próxima previsão
- **WHEN** dois blocos elegíveis contêm agora por início inclusivo e fim exclusivo
- **THEN** ambos ficam acessíveis como previstos agora, com indicação do planejamento sobreposto e sem escolha automática entre eles
- **AND** a próxima previsão é o menor início posterior a agora na janela anunciada de 366 dias; empates ficam acessíveis por identidade, e ausência é informada como ausência nessa janela

#### Scenario: Consultar o dia real independentemente da navegação
- **WHEN** o calendário exibe outra semana, o relógio atravessa meia-noite ou o usuário retorna à aba
- **THEN** o painel usa agora e os fusos explícitos das ocorrências, preservando a data civil das Daily Tasks e identificando seus fusos
- **AND** cada ocorrência aparece uma vez por referência completa, sem materializar recorrências ou gravar por atualização de relógio

### Requirement: Retirar Daily Task atendida das sugestões pendentes
Uma Daily Task SHALL deixar as sugestões pendentes após apontamento não excluído da ocorrência, ou execução da mesma atividade no seu dia civil/fuso, inclusive espontânea ou aberta. SHALL voltar quando a exclusão/correção eliminar toda evidência aplicável. Essa filtragem MUST NOT impedir repetição por calendário ou favoritas nem criar central de pendências.

#### Scenario: Executar e repetir tarefa diária
- **WHEN** há check-in da atividade hoje, intervalo com duração positiva intersectando hoje, ou apontamento vinculado à referência completa da tarefa
- **THEN** a tarefa sai das sugestões pendentes, inclusive enquanto sua atividade estiver em execução
- **AND** outras datas não são consideradas atendidas sem evidência correspondente; favoritas e calendário continuam permitindo nova execução válida

#### Scenario: Duas séries da mesma atividade e reversão de evidência
- **WHEN** existem duas Daily Tasks da mesma atividade no mesmo dia/fuso e ocorre execução espontânea nesse dia
- **THEN** ambas deixam a sugestão por atividade executada no dia, sem fabricar associação entre apontamento e ocorrências
- **AND** excluir ou corrigir a última evidência pode devolver sugestões, sem alterar planejamento ou apagar histórico

### Requirement: Gerenciar favoritas manuais ordenadas por identidade
O sistema SHALL permitir adicionar/remover atividades cadastradas e ordenar favoritas manualmente, sem duplicatas nem limite fixo de quantidade. SHALL persistir a ordem por conta localmente e sincronizá-la conforme Storage. Operação sem diferença MUST NOT criar escrita. Remover favorita MUST NOT alterar atividade, planejamento ou apontamento.

#### Scenario: Adicionar, remover e ordenar sem executar
- **WHEN** o usuário altera favoritas e recarrega com a mesma conta
- **THEN** recupera referências únicas e ordem salva; após confirmação no Drive outro dispositivo recupera a mesma configuração
- **AND** nenhum cadastro ou apontamento é criado por favoritar, remover ou mover; favorita repetida ou posição inalterada não gera operação

#### Scenario: Mais de vinte favoritas e conflito de ordem
- **WHEN** há mais de vinte favoritas ou dois dispositivos editam divergentemente sua ordem
- **THEN** todas continuam acessíveis em páginas de vinte itens, com movimentos que também atravessam páginas
- **AND** ordem divergente é preservada para escolha explícita de uma lista completa, sem escolher por relógio ou combinar posições silenciosamente

### Requirement: Atualizar disponibilidade das favoritas pelo cadastro
Favoritas SHALL guardar referência de atividade, apresentando nome/categoria atuais. Completed ou excluída MUST NOT aparecer como ação executável; a configuração SHALL permanecer removível e uma reativada SHALL recuperar sua posição. Favoritas MUST NOT impedir exclusão cadastral elegível nem restaurar cadastros excluídos.

#### Scenario: Renomear, reclassificar, concluir e reativar
- **WHEN** a atividade favorita muda de nome/categoria, é concluída ou reativada
- **THEN** a associação continua na mesma posição e usa os dados atuais
- **AND** durante conclusão fica somente no gerenciamento como indisponível; reativação válida volta a oferecer execução

#### Scenario: Excluir atividade sem histórico protegido
- **WHEN** o usuário confirma exclusão cadastral elegível de uma favorita
- **THEN** a referência fica indisponível e removível no gerenciamento, sem bloquear a exclusão ou apagar outras preferências
- **AND** consulta ou sincronização não recria a atividade excluída

### Requirement: Iniciar ou finalizar diretamente com horário atual
Sem execução aberta, iniciar atividade Active SHALL registrar o check-in pelo horário atual sem formulário de horários nem confirmação adicional, salvo escolha necessária de vínculo. Finalizar explicitamente SHALL usar agora, preservando a validação de intervalos de Tracking. Selecionar a própria atividade ativa MUST ser operação sem efeito.

#### Scenario: Iniciar, finalizar e clicar novamente
- **WHEN** o usuário inicia sem execução ativa ou aciona Finalizar na execução atual
- **THEN** ocorre uma única operação válida de check-in ou checkout, com confirmação local distinguível da remota
- **AND** selecionar a própria atividade ativa, duplo clique ou callback repetido não cria outro apontamento nem transforma seleção em checkout

#### Scenario: Relógio incompatível ou destino concluído
- **WHEN** agora não é posterior ao início do apontamento a finalizar, ou a atividade destino perdeu elegibilidade
- **THEN** o comando falha sem modificar registros/fila e informa a causa, orientando correção explícita do relógio ou apontamento quando aplicável

### Requirement: Confirmar troca em duas etapas sem gravar intenção parcial
Selecionar atividade diferente com execução aberta SHALL apresentar duas confirmações explícitas contextualizadas: revisão de origem/destino e confirmação final da troca. Nenhuma etapa anterior à confirmação final SHALL gravar cadastro, apontamento ou intenção de troca. Cancelar, Escape ou fechar SHALL preservar o estado anterior; undo MUST NOT substituir esse fluxo.

#### Scenario: Cancelar cada etapa
- **WHEN** o usuário seleciona outra atividade e cancela na primeira revisão ou na segunda confirmação
- **THEN** a atividade original permanece aberta, sem mudança nos registros ou fila e sem envio remoto provocado pela troca
- **AND** o foco retorna ao controle de origem ou a um destino estável do painel

#### Scenario: Revisar origem, destino e vínculo
- **WHEN** o usuário avança pelas duas confirmações
- **THEN** identifica a atividade a encerrar, a iniciar, o vínculo escolhido e que ambas usarão o instante da confirmação final
- **AND** nenhuma confirmação de troca é aceita implicitamente pela escolha de ocorrência ou pela edição de um campo

### Requirement: Efetivar troca integral no instante final
A troca confirmada SHALL encerrar a execução anterior e abrir a seguinte no mesmo instante UTC da confirmação final, em uma operação local integral com sua intenção durável de sincronização. SHALL preservar identidade, início e vínculo anterior e validar o estado completo. Falha de validação ou persistência local MUST preservar todos os dados/fila anteriores.

#### Scenario: Confirmar troca válida
- **WHEN** a base revisada continua válida e o usuário confirma a segunda etapa
- **THEN** o checkout anterior e check-in novo recebem exatamente o mesmo instante, com precisão preservada, sem sobreposição nem intervalo artificial
- **AND** somente uma operação de negócio é acrescentada à fila e há no máximo uma execução aberta

#### Scenario: Falhar durante commit composto
- **WHEN** validação falha ou a transação é abortada ao gravar qualquer registro ou a fila
- **THEN** nenhum checkout, check-in, cadastro novo ou pendência parcial é salvo e a execução anterior permanece aberta
- **AND** a interface anuncia falha local, sem confirmação otimista de troca

### Requirement: Revalidar contexto e concorrência antes de gravar
Comandos SHALL conferir documento, registros revisados e identidade no commit. Mudança real da base ou do vínculo na fronteira temporal SHALL exigir nova revisão, sem repetir troca automaticamente. Confirmação remota que altera somente metadados MUST NOT invalidar uma base de registros equivalente. Comandos repetidos SHALL evitar duplicação.

#### Scenario: Duas abas ou mudança durante confirmação
- **WHEN** outra operação encerra a origem, inicia atividade ou muda cadastro/planejamento depois da revisão
- **THEN** a confirmação obsoleta é rejeitada sem sobrescrever a operação concorrente e exige revisão atualizada
- **AND** dados da identidade anterior nunca reaparecem após troca de conta

#### Scenario: Avançar o relógio entre revisão e confirmação
- **WHEN** agora cruza limite de bloco ou dia e muda o vínculo automático revisado
- **THEN** a interface solicita nova revisão e duas confirmações se ainda for troca, sem gravar com vínculo diferente do apresentado
- **AND** na próxima confirmação válida usa um novo instante final comum, sem reaproveitar o horário de abertura do diálogo

### Requirement: Reutilizar associação de ocorrências de Tracking
As ações SHALL usar referência explicitamente selecionada ou associação inequívoca de Tracking no instante do check-in. Nenhuma candidata SHALL permitir espontâneo; várias SHALL oferecer escolha ou espontâneo antes de gravar. A filtragem visual de sugestões MUST NOT remover candidatas válidas do domínio de associação.

#### Scenario: Escolher ação contextual ou favorita
- **WHEN** o usuário seleciona previsão identificada ou favorita sem referência explícita
- **THEN** a previsão conserva sua referência válida e a favorita usa zero/uma/várias candidatas conforme Tracking
- **AND** ambiguidade nunca é resolvida por ordem visual; uma favorita pode executar novamente Daily Task já atendida

### Requirement: Cadastrar espontaneamente antes do primeiro apontamento
O sistema SHALL oferecer atividade existente ou cadastro mínimo novo com nome, categoria existente e critério. Daily Task SHALL ser inicial; Time Block SHALL permitir Fixed/Flexible antes de confirmar. Cadastro e início/troca SHALL ser uma operação local integral. Modalidade SHALL permanecer imutável após cadastro, sem planejamento automático.

#### Scenario: Criar Daily Task ou Time Block e iniciar
- **WHEN** o usuário revisa os campos válidos e confirma início, incluindo duas confirmações se houver troca
- **THEN** uma atividade Active e um apontamento são salvos juntos com categoria/critério/modalidade escolhidos
- **AND** nome equivalente ativo, categoria inválida ou flexibilidade ausente impedem tudo; cancelar não deixa cadastro vazio

#### Scenario: Orientar fluxo padrão de planejamento
- **WHEN** o catálogo não tem categoria disponível ou o usuário precisa cadastrar planejamento
- **THEN** o formulário oferece acesso aos cadastros e Planejamentos existentes, sem categoria fictícia, horários ou recorrência criados automaticamente
- **AND** atividade existente é reutilizada por identidade sem duplicação; modalidade continua imutável após confirmar

### Requirement: Recuperar preferências e trocas conforme Storage
Preferências e comandos SHALL reutilizar isolamento, fila durável, reconhecimento de tentativas e recuperação de conflitos de Storage. Sucesso local SHALL ser distinto do remoto. Formato novo desconhecido MUST bloquear escrita em clientes antigos preservando cópias. A troca local MUST NOT prometer atomicidade ou exclusividade distribuída no Drive.

#### Scenario: Falha remota depois do sucesso local
- **WHEN** a troca ou alteração de favoritas é salva localmente e o Drive falha, retorna cota ou perde resposta
- **THEN** todos os efeitos locais e a operação sobrevivem ao reload da mesma conta, com pendência e retry aplicáveis
- **AND** releitura reconhece todas as transições antes de remover a operação; não confirma só metade nem cria outro apontamento

#### Scenario: Mesclar ou receber formato desconhecido
- **WHEN** favoritas e apontamentos independentes são sincronizados, ou cliente antigo encontra as novas preferências
- **THEN** mudanças compatíveis são preservadas e união inválida é retida para resolução; cliente incompatível bloqueia escrita sem reduzir o documento
- **AND** conflito de listas mostra favoritas compreensíveis para escolher a configuração completa

### Requirement: Operar painel e confirmações de forma acessível
O painel SHALL acompanhar temas claro/escuro, operar por teclado/toque e evitar overflow da página. SHALL oferecer nomes/rótulos claros, foco visível, confirmação modal com foco contido e retorno, ações de reordenação sem arraste obrigatório e erro anunciado. Atualização de relógio MUST NOT roubar foco, reiniciar rolagem ou anunciar duração a cada segundo.

#### Scenario: Usar em desktop e celular
- **WHEN** há nomes longos, muitas favoritas e previsões sobrepostas nos dois temas
- **THEN** o usuário consegue iniciar, finalizar, revisar/cancelar troca e ordenar com controles acessíveis sem depender de hover/cor/gestos
- **AND** recolher a lista preserva execução atual, comandos principais e acesso às demais ações

#### Scenario: Erro ou controle que deixa a lista
- **WHEN** ocorre falha local/remota, ou uma tarefa sai das sugestões após iniciar
- **THEN** a mensagem distingue resultado e recuperação, o foco permanece em controle estável e o calendário mantém sua rolagem
- **AND** atualizações temporais não produzem escritas nem anúncios contínuos de duração
