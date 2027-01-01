# time-tracker Specification

## Purpose

Disponibilizar a entrada privada do Time Tracker no My Hub, com apresentação inicial honesta e acesso independente da autorização de armazenamento remoto.

## Requirements

### Requirement: Disponibilizar entrada privada do Time Tracker
O sistema SHALL registrar Time Tracker em `/#/time-tracker` e disponibilizar seu acesso na Home e Sidebar somente com autenticação válida, aplicando a proteção de rotas pessoais existente.

#### Scenario: Descobrir e abrir o módulo autenticado
- **WHEN** o usuário com identidade válida abre a Home ou Sidebar
- **THEN** encontra Time Tracker e consegue abrir sua página em `/#/time-tracker`
- **AND** a navegação identifica o destino atual

#### Scenario: Visitante sem login
- **WHEN** o usuário sem sessão válida abre a Home ou acessa diretamente `/#/time-tracker`
- **THEN** não encontra acesso ao módulo na Home ou Sidebar nem vê seu conteúdo privado
- **AND** o endereço pessoal segue o encaminhamento público existente, preservando o destino em memória para retorno após login

#### Scenario: Restaurar a sessão no endereço direto
- **WHEN** o usuário atualiza `/#/time-tracker` e a restauração de identidade está em andamento
- **THEN** vê a verificação existente sem conteúdo privado ou redirecionamento prematuro
- **AND** uma sessão válida mantém o destino; ausência ou expiração impede o acesso segundo a proteção existente

#### Scenario: Encerrar sessão com o módulo aberto
- **WHEN** o usuário sai ou sua sessão expira enquanto consulta Time Tracker
- **THEN** a página privada deixa de ser exibida e seus acessos são ocultados

### Requirement: Permitir acesso independente do Drive
O sistema SHALL permitir abrir Time Tracker com identidade válida sem exigir autorização Google Drive nem iniciar consentimento automaticamente. Sem autorização, SHALL usar somente dados locais disponíveis. Com autorização válida e conta conferida, ativação ou retorno ao módulo SHALL permitir leitura e sincronização do documento próprio conforme `time-tracker-storage`.

#### Scenario: Abrir com Drive desconectado
- **WHEN** o usuário autenticado sem conexão Drive abre Time Tracker
- **THEN** a página é exibida sem solicitar conexão ou realizar operações Drive
- **AND** dados locais disponíveis e pendências da mesma conta podem ser restaurados, com indicação de desconexão

#### Scenario: Abrir com Drive conectado
- **WHEN** o usuário autenticado com conexão Drive válida abre Time Tracker
- **THEN** o módulo pode conferir seu documento e retomar pendências elegíveis sem abrir novo consentimento
- **AND** não envia alterações manuais de Mangás nem cria arquivo quando não há intenção explícita de inicialização ou alteração

#### Scenario: Restaurar identidade sem credencial Drive
- **WHEN** o usuário recarrega Time Tracker e seu login válido é restaurado
- **THEN** dados e pendências locais retornam somente para a mesma conta
- **AND** o módulo informa que sincronizar exige reconexão por ação explícita, sem restaurar token Drive persistido

### Requirement: Apresentar capacidades disponíveis do Time Tracker
O sistema SHALL apresentar título Time Tracker, categorias/atividades conforme `time-tracker-activities`, planejamentos conforme `time-tracker-scheduling`, calendário conforme `time-tracker-calendar`, apontamentos conforme `time-tracker-tracking`, ações rápidas conforme `time-tracker-quick-actions` e estado real de armazenamento. SHALL preservar inicialização vazia explícita e recuperação da sincronização. MUST NOT apresentar registros fictícios nem relatórios ainda indisponíveis.

#### Scenario: Consultar a primeira entrega
- **WHEN** o usuário autorizado abre o módulo na entrega 1.0.0
- **THEN** encontra título e mensagem informativa sobre a etapa inicial
- **AND** não encontra cadastro de atividades, calendário, temporizador, ações rápidas ou relatórios indisponíveis

#### Scenario: Consultar a infraestrutura da entrega 1.1.0
- **WHEN** o usuário autorizado abre o módulo com a infraestrutura de armazenamento disponível
- **THEN** encontra indicação de estado local, pendência, confirmação remota ou falha conforme a situação real
- **AND** dispõe das ações aplicáveis para ativar armazenamento após ausência remota confirmada, conferir ou repetir sincronização, reconectar e tratar conflitos
- **AND** nenhuma categoria, atividade ou execução fictícia é inserida na aplicação para demonstrar a entrega

#### Scenario: Gerenciar categorias e atividades na entrega 1.2.2
- **WHEN** o usuário autorizado abre o módulo na entrega de Activity Management
- **THEN** encontra submenus com páginas próprias para Atividades, Categorias e Sincronização; os cadastros usam tabelas, filtros, ações e paginação de 20 itens
- **AND** pode usar o catálogo local inicializado mesmo sem Drive, mantendo pendências e recuperação existentes
- **AND** não encontra controles de features futuras nem cadastros demonstrativos

#### Scenario: Gerenciar planejamentos na entrega 1.3.0
- **WHEN** o usuário autorizado abre Time Tracker com Activity Scheduling disponível
- **THEN** encontra Planejamentos em `/#/time-tracker/schedules`, ao lado de Atividades, Categorias e Sincronização, com gerenciamento independente do calendário
- **AND** pode consultar configurações, séries, ocorrências e cancelamentos e gravar operações válidas na base local inicializada, inclusive sem Drive
- **AND** não encontra controles de calendário interativo, apontamentos, ações rápidas ou relatórios ainda não entregues

#### Scenario: Proteger o acesso direto ao planejamento
- **WHEN** o usuário abre ou recarrega `/#/time-tracker/schedules` durante restauração de sessão, sem sessão válida ou após logout
- **THEN** a rota segue a proteção privada existente, sem exibir dados antecipadamente, e remove dados e formulários da identidade anterior

#### Scenario: Consultar o calendário na entrega 1.4.0
- **WHEN** o usuário autorizado abre Time Tracker com Calendar Interface disponível
- **THEN** encontra Calendário em `/#/time-tracker/calendar` como entrada padrão do módulo e submenu próprio
- **AND** Planejamentos permanece disponível em `/#/time-tracker/schedules`, com Atividades, Categorias e Sincronização preservadas
- **AND** não encontra apontamentos fictícios, check-in/out, ações rápidas ou relatórios futuros

#### Scenario: Proteger e restaurar a rota do calendário
- **WHEN** o usuário acessa diretamente Calendário, restaura sessão ou retorna ao módulo após login
- **THEN** a rota aplica a proteção privada existente e preserva o destino solicitado; o endereço raiz do módulo retorna ao Calendário
- **AND** logout, expiração ou troca de identidade removem conteúdo, seleção de ocorrência e rascunhos da identidade anterior

#### Scenario: Registrar execução na entrega 1.5.0
- **WHEN** o usuário autorizado abre o módulo com Time Tracking disponível
- **THEN** encontra Apontamentos em `/#/time-tracker/entries`, ao lado das seções existentes, e mantém Calendário como entrada padrão
- **AND** pode iniciar/finalizar atividades existentes, registrar retroativo, corrigir e excluir histórico nos formulários correspondentes, com estado local/remoto real e sem Quick Actions ou relatórios futuros

#### Scenario: Proteger apontamentos e recuperar execução da mesma conta
- **WHEN** o usuário acessa diretamente Apontamentos ou recarrega com execução aberta
- **THEN** a rota aguarda identidade válida e recupera somente dados e pendências da mesma conta
- **AND** logout, expiração ou troca removem conteúdo, execução visível e rascunhos anteriores sem apagar suas pendências duráveis

#### Scenario: Usar Quick Actions na entrega 1.6.0
- **WHEN** o usuário autorizado abre qualquer seção do Time Tracker com Quick Actions disponível
- **THEN** encontra painel contextual e favoritas, início/fim diretos, troca com duas confirmações e cadastro espontâneo mínimo conforme a capacidade própria
- **AND** Calendário permanece como entrada padrão, os fluxos detalhados continuam disponíveis e outros módulos não recebem ações globais

#### Scenario: Proteger o painel e suas confirmações
- **WHEN** há restauração de sessão, logout, expiração ou troca de identidade durante consulta ou confirmação de ação rápida
- **THEN** o painel segue a proteção existente, sem expor dados antecipados ou de outra conta
- **AND** remove rascunhos e confirmações anteriores sem apagar pendências duráveis por conta

### Requirement: Integrar a apresentação ao shell existente
O sistema SHALL apresentar Time Tracker com os temas, hierarquia visual e comportamento responsivo do hub, mantendo navegação por teclado, foco visível e controles utilizáveis em computador e celular.

#### Scenario: Alternar o tema no módulo
- **WHEN** o usuário abre Time Tracker e alterna entre claro e escuro
- **THEN** a página acompanha o tema escolhido sem perder legibilidade ou navegação

#### Scenario: Navegar em computador ou celular
- **WHEN** o usuário abre Time Tracker pela Home ou menu em computador ou celular
- **THEN** encontra conteúdo sem cortes ou rolagem horizontal da página
- **AND** consegue operar a navegação existente por teclado, incluindo abertura e fechamento do menu
