# time-tracker-storage Specification

## Purpose

Preservar os dados privados do Time Tracker localmente e no Drive, com isolamento por identidade, confirmação observável e reconciliação segura para alternância sequencial de dispositivos.

## Requirements

### Requirement: Oferecer contratos de persistência independentes
O Time Tracker SHALL acessar dados por contratos substituíveis de Repository e armazenamento remoto. Domínio e aplicação MUST permanecer independentes de IndexedDB, JSON, Drive e APIs de navegador. Persistência e sincronização SHALL ter responsabilidades distintas.

#### Scenario: Substituir os adapters nos testes
- **WHEN** os mesmos casos de uso são executados com adapters de teste ou reais
- **THEN** os contratos mantêm leitura, commit integral e resultados equivalentes sem mudar a lógica de domínio ou aplicação

### Requirement: Confirmar alterações locais de forma integral e durável
O sistema SHALL confirmar salvamento local somente após persistir integralmente os dados e a intenção de sincronização da mesma operação. Falha local MUST preservar o estado anterior e informar que a alteração não foi salva. Operações compostas SHALL ocorrer integralmente ou não ocorrer.

#### Scenario: Reabrir após edição sem Drive
- **WHEN** uma alteração válida foi confirmada localmente e o usuário recarrega com sessão válida da mesma conta
- **THEN** recupera dados e pendências com suas identidades originais sem depender de uma autorização Drive

#### Scenario: Transação local abortada
- **WHEN** bloqueio, cota, indisponibilidade ou abort da persistência impedem um commit
- **THEN** nem os dados novos nem uma fila parcial são confirmados
- **AND** o usuário vê a falha sem receber confirmação de salvamento local ou remoto

#### Scenario: Interromper operação composta
- **WHEN** uma operação de teste altera dois registros e falha antes de concluir
- **THEN** nenhum dos dois registros nem sua intenção de envio é persistido parcialmente

### Requirement: Isolar armazenamento e operações por identidade
O sistema SHALL liberar dados locais somente após validar a identidade Google correspondente. Logout, expiração ou troca MUST remover dados visíveis, credenciais e agendamentos anteriores, preservando pendências duráveis por conta. Respostas antigas MUST NOT usar credenciais nem atualizar a visão de outra identidade.

#### Scenario: Trocar de A para B com envio pendente
- **WHEN** A possui pendências ou uma requisição em andamento e o login muda para B
- **THEN** B não vê dados, links ou conflitos de A e nenhuma tentativa de A usa a autorização de B
- **AND** o resultado tardio de A não atualiza B; as pendências de A voltam somente após login válido de A

#### Scenario: Desconectar somente o Drive
- **WHEN** o Drive é desconectado ou sua autorização expira com login ainda válido
- **THEN** dados locais disponíveis continuam acessíveis e alterações locais válidas podem ser preservadas
- **AND** o envio espera nova autorização explícita da mesma conta

### Requirement: Usar documento remoto próprio e descoberta conservadora
O sistema SHALL armazenar Time Tracker em documento JSON privado próprio, identificado independentemente do nome. Somente ausência confirmada SHALL habilitar criação inicial explícita. Busca incompleta, duplicidade, perda de acesso ou desaparecimento de documento conhecido MUST bloquear substituição automática e preservar dados locais.

#### Scenario: Inicializar armazenamento real vazio
- **WHEN** uma consulta completa confirma ausência e o usuário solicita ativar o armazenamento
- **THEN** o sistema prepara localmente e sincroniza um documento válido sem registros de negócio fictícios
- **AND** nova leitura confirma o documento próprio sem alterar `my-hub.json`

#### Scenario: Ambiguidade ou desaparecimento
- **WHEN** há vários candidatos, busca incompleta ou um documento anteriormente conhecido fica inacessível
- **THEN** o sistema informa a condição e mantém dados e pendências sem escolher, recriar ou sobrescrever arquivo automaticamente

### Requirement: Preservar fatos e evolução do formato
O sistema SHALL versionar os dados persistidos e preservar fatos, configurações históricas, exceções e referências estáveis. Projeções determinísticas SHALL poder ser reconstruídas sem persistir todas as ocorrências ou relatórios. Formato incompatível ou inválido MUST bloquear gravação sem apagar cópias utilizáveis.

#### Scenario: Transportar execução aberta e histórico
- **WHEN** o contrato recebe dados de teste com execução aberta, configurações históricas e exceções
- **THEN** preserva suas identidades, instantes e referências entre persistência e sincronização
- **AND** não infere término, recalcula o fato original nem materializa recorrências futuras

#### Scenario: Receber versão não suportada
- **WHEN** o conteúdo local ou remoto declara formato ou tipo de dado não suportado
- **THEN** o sistema informa incompatibilidade e impede publicação de uma versão reduzida ou vazia
- **AND** preserva o conteúdo original e as pendências disponíveis para recuperação

### Requirement: Sincronizar automaticamente sob condições válidas
O sistema SHALL agrupar alterações próximas, serializar ciclos e sincronizar com módulo ativo, aba visível, identidade e autorização válidas. Reativação, reconexão, retorno da rede e novas alterações SHALL permitir retomada. Consentimento automático, polling contínuo, escrita sem mudança e envio da fila manual de Mangás MUST NOT ocorrer.

#### Scenario: Editar durante um envio
- **WHEN** uma alteração local é salva enquanto outro lote está sendo sincronizado
- **THEN** o lote em andamento mantém sua identidade e a nova edição fica durável para um ciclo posterior
- **AND** a confirmação do lote anterior não confirma nem descarta a edição posterior

#### Scenario: Retornar sem alterações
- **WHEN** o usuário retorna ao módulo com autorização válida e a leitura não encontra diferenças
- **THEN** o sistema atualiza a confirmação de leitura sem criar documento, operação ou escrita redundante

#### Scenario: Recarregar ou ficar sem rede
- **WHEN** há pendências duráveis e ocorre refresh ou indisponibilidade da rede
- **THEN** as pendências sobrevivem e o estado informa o motivo da espera
- **AND** o sistema não abre consentimento nem promete sincronização com aplicação fechada ou login não validado

### Requirement: Mesclar mudanças compatíveis por identidade e base conhecida
O sistema SHALL reconciliar registros por identidade, revisões e base comum conhecida, mesclando alterações independentes compatíveis. Datas de relógio MUST NOT decidir a substituição indiscriminada do documento. Ausência sem exclusão explícita MUST NOT apagar registros; mudanças divergentes no mesmo registro SHALL exigir resolução.

#### Scenario: Alternar sequencialmente entre dispositivos
- **WHEN** o segundo dispositivo consulta dados confirmados pelo primeiro e posteriormente sincroniza suas alterações
- **THEN** recupera o estado confirmado e preserva a identidade dos registros sem duplicação
- **AND** o contrato permite recuperar informação de execução aberta sem implementar check-in/out nesta entrega

#### Scenario: Alterar registros distintos com uma base comum
- **WHEN** local e remoto modificam registros diferentes e a união satisfaz a integridade
- **THEN** a reconciliação preserva ambas as mudanças e envia somente se houver diferença do remoto

#### Scenario: Alterar o mesmo registro divergentemente
- **WHEN** local e remoto possuem alterações incompatíveis do mesmo registro a partir da base conhecida
- **THEN** nenhuma versão vence por data; as versões são preservadas e o envio fica bloqueado para decisão manual

#### Scenario: Receber cópia incompleta sem exclusão explícita
- **WHEN** uma cópia deixa de conter um registro da base sem apresentar marcador de exclusão
- **THEN** o sistema não interpreta a ausência como exclusão e preserva as cópias para conferência de integridade

### Requirement: Validar integridade antes de publicar reconciliação
O sistema MUST validar o estado completo antes de aceitar commit ou publicar reconciliação. Vínculos inválidos, dois apontamentos abertos ou sobreposição real SHALL impedir publicação. Sobreposição de planejamento MUST NOT ser confundida com sobreposição real. Histórico válido de atividade concluída SHALL permanecer preservado.

#### Scenario: Conflito entre registros diferentes
- **WHEN** duas cópias isoladamente válidas contêm apontamentos abertos diferentes ou intervalos reais sobrepostos na união
- **THEN** o sistema preserva ambas e registra conflito sem enviar uma união inválida

#### Scenario: Exclusão em conflito com referência
- **WHEN** a união exclui uma categoria ou atividade ainda referenciada
- **THEN** a reconciliação é bloqueada e as versões envolvidas permanecem recuperáveis

#### Scenario: Planejamentos sobrepostos e execução histórica
- **WHEN** dados de teste válidos têm blocos planejados sobrepostos ou apontamentos antigos de atividade concluída
- **THEN** esses fatos não são rejeitados pelas regras de exclusividade de execução

### Requirement: Impedir ressurreição silenciosa de exclusões
O sistema SHALL preservar exclusões explícitas e sua identidade através de sincronização e repetição. Uma cópia antiga MUST NOT restaurar um registro excluído. Exclusão e edição concorrentes SHALL exigir decisão manual; marcadores de exclusão MUST NOT ser removidos automaticamente nesta entrega.

#### Scenario: Reencontrar cópia antiga
- **WHEN** um dispositivo apresenta um registro anterior à exclusão confirmada
- **THEN** a exclusão permanece e o registro não reaparece como ativo

#### Scenario: Editar e excluir sem base compatível
- **WHEN** uma cópia exclui e outra edita o mesmo registro sem uma sequência confirmada entre elas
- **THEN** o sistema preserva ambas as intenções e solicita resolução, sem escolher pela data

### Requirement: Repetir tentativas sem duplicar efeitos
O sistema SHALL persistir a identidade do lote e da criação de arquivo antes de enviar. Após falha ou resposta perdida, SHALL conferir o remoto antes de repetir e reconhecer operações já confirmadas. Apenas intenções comprovadamente incluídas SHALL sair da fila; uma leitura divergente MUST manter a tentativa recuperável.

#### Scenario: Perder resposta de criação ou atualização
- **WHEN** o Drive conclui a gravação e a resposta se perde, inclusive seguida de refresh
- **THEN** nova leitura permite reconhecer o lote e seus efeitos sem duplicar registros ou criar outro arquivo
- **AND** edições posteriores continuam pendentes e confirmação incerta não é apresentada como sucesso

#### Scenario: Falhar no commit local de confirmação
- **WHEN** a releitura remota confirma o envio mas a persistência local da confirmação falha
- **THEN** a fila anterior permanece recuperável e a próxima tentativa reconhece o envio concluído

### Requirement: Preservar e resolver conflitos explicitamente
O sistema SHALL preservar base, versões local/remota e operações conflitantes antes de substituir cópias locais. SHALL oferecer adiar ou confirmar uma seleção explícita para o conjunto afetado, mantendo alterações independentes. Nova leitura e validação integral MUST preceder o envio; seleção inválida ou remota novamente alterada MUST manter o bloqueio.

#### Scenario: Adiar ou cancelar resolução
- **WHEN** o usuário adia ou cancela a resolução
- **THEN** nenhuma versão é enviada ou descartada e o conflito permanece após refresh

#### Scenario: Confirmar resolução válida
- **WHEN** o usuário revisa as versões do conjunto afetado e confirma uma combinação válida
- **THEN** uma nova operação durável registra a decisão, mantém cópias de recuperação e preserva alterações independentes
- **AND** somente após nova conferência remota pode ser sincronizada e confirmada

### Requirement: Distinguir confirmação local, remota e condições de espera
O sistema SHALL expor salvamento local, pendência, sincronização, confirmação remota, erro e conflito separadamente. Motivo da pausa, última confirmação e ação de recuperação SHALL estar disponíveis sem expor credenciais. Confirmação de leitura vazia MUST NOT alegar gravação de dados de negócio.

#### Scenario: Salvar localmente com falha remota
- **WHEN** o commit local conclui e o Drive falha
- **THEN** a interface informa que os dados estão salvos neste dispositivo e ainda não confirmados no Drive
- **AND** apresenta a causa e uma ação de recuperação compatível

#### Scenario: Homologar sem cadastros fictícios
- **WHEN** o titular ativa o armazenamento em um dispositivo e consulta no outro
- **THEN** pode conferir inicialização e leitura do mesmo documento vazio real sem criar categorias, atividades ou apontamentos de teste em produção

### Requirement: Respeitar cotas e compatibilidade existente
O sistema SHALL aplicar retentativas limitadas com backoff em falhas transitórias e interromper automação em incompatibilidade, conflito ou falta de autorização. SHALL permitir medir chamadas sem dados privados e verificar configuração gratuita efetiva. MUST preservar acesso, documento, cache e sincronização manual de Mangás, sem habilitar cobrança.

#### Scenario: Drive limitar uso
- **WHEN** a API retorna limitação temporária ou erro transitório
- **THEN** a fila é preservada e as retentativas são espaçadas e limitadas sem polling contínuo

#### Scenario: Conferir regressão e consumo
- **WHEN** a nova infraestrutura é exercitada junto com Conexão e Mangás
- **THEN** o novo ciclo não prepara nem envia operações manuais legadas e suas chamadas podem ser contabilizadas separadamente
- **AND** a homologação registra consumo observado e verificação das cotas efetivas sem mudar plano ou faturamento
