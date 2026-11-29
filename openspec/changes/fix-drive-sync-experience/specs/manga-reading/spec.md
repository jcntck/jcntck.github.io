# Spec Delta

## MODIFIED Requirements

### Requirement: Sincronizar pelo estado compartilhado
O módulo MUST consumir o login e a sincronização compartilhados. O cadastro e a edição MUST aguardar uma leitura remota ou cache válido e preservar as demais seções e campos compatíveis. A biblioteca e a fila compartilhada SHALL ser persistidas no localStorage por identidade Google, restauradas somente após validar o login correspondente e preservadas em refresh/desconexão. Falha de cache MUST ser informada sem perder o estado em memória.

#### Scenario: Login restaurado e Drive desconectado
- **WHEN** o leitor abre o módulo após refresh com login válido
- **THEN** consulta a biblioteca em cache e usa Sincronizar para reconectar quando necessário, com aviso persistente de desconexão e sem painel redundante ou popup automático
- **AND** uma biblioteca ainda desconhecida não é apresentada como vazia

#### Scenario: Falha ou conflito de envio
- **WHEN** a sincronização de uma leitura falha ou detecta divergência
- **THEN** o formulário e as alterações pendentes são preservados sem indicação de salvamento remoto
- **AND** o leitor pode reconectar para tentar novamente ou reler aplicando a mescla por obra e data individual

#### Scenario: Envio manual solicitado ao fim das edições
- **WHEN** o leitor prepara uma leitura após carregar a biblioteca
- **THEN** cadastrar, corrigir, buscar e ordenar não enviam requisições ao Drive
- **AND** somente a ação explícita Sincronizar envia a seção consolidada, mesmo se o automático estiver ligado em Conexão
- **AND** a operação modifica somente `modules.mangas`, preservando diagnóstico, outros módulos e propriedades extras

### Requirement: Centralizar a conexão e indicar seu estado
O módulo SHALL observar a sessão Drive compartilhada e oferecer sincronização manual, permitindo reconexão pelo mesmo clique explícito em Sincronizar. Gestão da conexão SHALL permanecer em Conexão, sem outro painel de autorização. Desconexão, expiração e erro SHALL alertar o leitor persistentemente, inclusive com cache válido, e preservar pendências; envio MUST aguardar autorização, conta e documento conferidos. Cache válido MUST permitir consulta e edição local.

#### Scenario: Desconectar ou expirar durante o uso
- **WHEN** a conexão fica indisponível durante o uso do módulo
- **THEN** o botão Sincronizar permanece o caminho de reconexão, sem painel redundante de desconexão ou dica temporal
- **AND** a aplicação não abre popup nem envia ou cria arquivo automaticamente

#### Scenario: Sincronizar a partir da biblioteca sem token válido
- **WHEN** o leitor autenticado aciona Sincronizar e o serviço de autorização está disponível, mas não há token Drive válido
- **THEN** o fluxo compartilhado solicita autorização para a conta do login e, se concluir, confere conta e documento antes de prosseguir com a sincronização solicitada
- **AND** não exige navegar à página Conexão nem repetir o clique após autorização bem-sucedida

#### Scenario: Não concluir a reconexão
- **WHEN** o leitor cancela, recusa, escolhe conta diferente ou o serviço de autorização falha
- **THEN** a interface informa o resultado recuperável, preserva login válido e pendências não superadas e permite nova tentativa
- **AND** nenhum envio pendente ocorre antes da conferência bem-sucedida da conta e do documento

#### Scenario: Resolver a mescla no mesmo acionamento
- **WHEN** o leitor clica Sincronizar e a conferência remota cria uma pendência de mesclagem
- **THEN** o mesmo ciclo envia e confirma a união sem exigir segundo clique
- **AND** falhas interrompem o ciclo preservando as alterações e um aviso persistente, sem anunciar sucesso remoto
