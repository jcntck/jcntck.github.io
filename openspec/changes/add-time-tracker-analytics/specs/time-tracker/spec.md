# Time Tracker — Spec Delta

## MODIFIED Requirements

### Requirement: Apresentar capacidades disponíveis do Time Tracker
O sistema SHALL apresentar título Time Tracker, categorias/atividades conforme `time-tracker-activities`, planejamentos conforme `time-tracker-scheduling`, calendário conforme `time-tracker-calendar`, apontamentos conforme `time-tracker-tracking`, ações rápidas conforme `time-tracker-quick-actions`, relatórios conforme `time-tracker-analytics` e estado real de armazenamento. SHALL preservar inicialização vazia explícita e recuperação da sincronização. MUST NOT apresentar registros fictícios nem relatórios ainda indisponíveis.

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

#### Scenario: Analisar tempo na entrega 1.7.0
- **WHEN** o usuário autorizado abre o módulo com Time Analytics disponível
- **THEN** encontra Relatórios em `/#/time-tracker/reports`, com períodos e detalhamentos conforme a capacidade de analytics
- **AND** Calendário continua como entrada padrão e os submenus, Quick Actions e fluxos anteriores permanecem disponíveis

#### Scenario: Proteger acesso direto aos relatórios
- **WHEN** o usuário abre ou recarrega Relatórios durante restauração, sem sessão válida ou durante troca/logout
- **THEN** a rota aguarda identidade validada e aplica o encaminhamento privado existente, preservando destino de retorno em memória
- **AND** dados e seleções da identidade anterior deixam de ser exibidos, sem exigir autorização Drive para consultar base local válida
