## MODIFIED Requirements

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

### Requirement: Apresentar somente a fundação disponível
O sistema SHALL apresentar título Time Tracker, explicação da evolução gradual e estado real do armazenamento disponível. SHALL oferecer inicialização vazia explícita, acompanhamento e recuperação da sincronização. MUST NOT apresentar registros fictícios, calendários simulados, métricas ou controles de features de negócio indisponíveis.

#### Scenario: Consultar a primeira entrega
- **WHEN** o usuário autorizado abre o módulo na entrega 1.0.0
- **THEN** encontra título e mensagem informativa sobre a etapa inicial
- **AND** não encontra cadastro de atividades, calendário, temporizador, ações rápidas ou relatórios indisponíveis

#### Scenario: Consultar a infraestrutura da entrega 1.1.0
- **WHEN** o usuário autorizado abre o módulo com a infraestrutura de armazenamento disponível
- **THEN** encontra indicação de estado local, pendência, confirmação remota ou falha conforme a situação real
- **AND** dispõe das ações aplicáveis para ativar armazenamento após ausência remota confirmada, conferir ou repetir sincronização, reconectar e tratar conflitos
- **AND** nenhuma categoria, atividade ou execução fictícia é inserida na aplicação para demonstrar a entrega
