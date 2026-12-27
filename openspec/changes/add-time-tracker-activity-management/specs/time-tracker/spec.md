## RENAMED Requirements

- FROM: `### Requirement: Apresentar somente a fundação disponível`
- TO: `### Requirement: Apresentar capacidades disponíveis do Time Tracker`

## MODIFIED Requirements

### Requirement: Apresentar capacidades disponíveis do Time Tracker
O sistema SHALL apresentar título Time Tracker, gerenciamento de categorias/atividades conforme `time-tracker-activities` e estado real de armazenamento. SHALL preservar inicialização vazia explícita, acompanhamento e recuperação da sincronização. MUST NOT apresentar registros fictícios nem controles de calendário, planejamento, execução, ações rápidas ou relatórios ainda indisponíveis.

#### Scenario: Consultar a primeira entrega
- **WHEN** o usuário autorizado abre o módulo na entrega 1.0.0
- **THEN** encontra título e mensagem informativa sobre a etapa inicial
- **AND** não encontra cadastro de atividades, calendário, temporizador, ações rápidas ou relatórios indisponíveis

#### Scenario: Consultar a infraestrutura da entrega 1.1.0
- **WHEN** o usuário autorizado abre o módulo com a infraestrutura de armazenamento disponível
- **THEN** encontra indicação de estado local, pendência, confirmação remota ou falha conforme a situação real
- **AND** dispõe das ações aplicáveis para ativar armazenamento após ausência remota confirmada, conferir ou repetir sincronização, reconectar e tratar conflitos
- **AND** nenhuma categoria, atividade ou execução fictícia é inserida na aplicação para demonstrar a entrega

#### Scenario: Gerenciar categorias e atividades na entrega 1.2.1
- **WHEN** o usuário autorizado abre o módulo na entrega de Activity Management
- **THEN** encontra submenus com páginas próprias para Atividades, Categorias e Sincronização; os cadastros usam tabelas, filtros, ações e paginação de 20 itens
- **AND** pode usar o catálogo local inicializado mesmo sem Drive, mantendo pendências e recuperação existentes
- **AND** não encontra controles de features futuras nem cadastros demonstrativos
