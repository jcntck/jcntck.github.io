# time-tracker-activities Specification

## Purpose

Permitir gerenciar categorias e identidades reutilizáveis de atividades do Time Tracker, preservando vínculos, histórico e ciclo de vida com persistência privada local-first.

## Requirements

### Requirement: Validar nomes cadastrais equivalentes
O sistema SHALL exigir nomes de categoria e atividade com 1 a 120 pontos de código Unicode após aparar e reduzir espaços consecutivos. SHALL comparar nomes sem diferenças de caixa ou espaços supérfluos, preservando acentos. Categorias equivalentes e atividades Active equivalentes na mesma categoria MUST ser rejeitadas.

#### Scenario: Normalizar espaços e comparar caixa
- **WHEN** existe a categoria `Vida pessoal` e o usuário tenta criar ou renomear outra para `  VIDA   pessoal  `
- **THEN** a alteração é rejeitada sem criar operação de sincronização

#### Scenario: Validar obrigatoriedade e limite
- **WHEN** o usuário confirma nome vazio, composto somente por espaços ou com mais de 120 pontos de código após normalização
- **THEN** recebe erro no campo e o cadastro anterior permanece intacto

#### Scenario: Preservar nome legado sem truncamento
- **WHEN** um registro de versão anterior possui nome acima do limite novo e o usuário consulta ou executa ação sem renomeá-lo
- **THEN** o nome e os demais dados permanecem preservados e a ação é validada pelas regras aplicáveis
- **AND** o limite de nome é exigido ao cadastrar ou informar um novo nome

#### Scenario: Aceitar combinações sem duplicação ativa
- **WHEN** duas atividades têm nome equivalente em categorias distintas, ou uma está Completed e a outra Active na mesma categoria
- **THEN** ambas são permitidas com identidades independentes
- **AND** duas Active equivalentes na mesma categoria são impedidas, inclusive em edição, transferência ou reativação

### Requirement: Gerenciar categorias preservando associações
O sistema SHALL criar e renomear categorias preservando sua identidade. SHALL excluir somente categoria sem atividades não excluídas associadas, incluindo Completed. Exclusão SHALL exigir confirmação explícita e conservar o marcador de exclusão da infraestrutura existente.

#### Scenario: Criar e renomear categoria
- **WHEN** o usuário salva uma categoria válida e posteriormente altera seu nome
- **THEN** a categoria mantém a identidade e as atividades associadas passam a exibir o novo nome sem recriação

#### Scenario: Bloquear exclusão de categoria utilizada
- **WHEN** o usuário tenta excluir categoria com atividade Active ou Completed associada
- **THEN** a exclusão é impedida e informa a necessidade de tratar as atividades antes
- **AND** nenhuma atividade é transferida ou excluída automaticamente

#### Scenario: Excluir ou cancelar exclusão de categoria vazia
- **WHEN** o usuário confirma a exclusão de categoria sem associações
- **THEN** a categoria sai da listagem utilizável com exclusão durável e sincronizável
- **AND** cancelar a confirmação não altera os dados

### Requirement: Cadastrar atividade com características válidas
O sistema SHALL cadastrar atividade com nome, categoria existente, critério Duration/Frequency, modalidade Time Block/Daily Task e estado Active. Time Block SHALL exigir Fixed/Flexible; Daily Task MUST NOT possuir flexibilidade de bloco. O cadastro reutilizável SHALL permitir Daily Task como padrão sem executar check-in.

#### Scenario: Cadastrar combinações válidas
- **WHEN** o usuário confirma atividade com qualquer critério e modalidade válidos, incluindo flexibilidade quando Time Block
- **THEN** uma identidade própria Active é persistida e fica disponível para reutilização

#### Scenario: Categoria ou combinação inválida
- **WHEN** o usuário confirma categoria inexistente ou excluída, critério inválido, Time Block sem flexibilidade ou Daily Task com flexibilidade
- **THEN** o cadastro é impedido sem persistência parcial

#### Scenario: Escolher modalidade antes da confirmação
- **WHEN** um formulário novo inicia como Daily Task e o usuário escolhe Time Block e sua flexibilidade antes de salvar
- **THEN** a atividade é criada como Time Block, sem apontamento, horário ou planejamento automático
- **AND** esse contrato pode ser reutilizado pelo cadastro espontâneo futuro

### Requirement: Editar identidade e critério sem reescrever fatos
O sistema SHALL permitir alterar nome, categoria e critério de atividade preservando identidade, origem e vínculos. Duration e Frequency SHALL compartilhar os mesmos fatos de execução; mudar critério MUST NOT modificar apontamentos. A categoria atual SHALL ser a referência para classificação histórica, sem duplicar classificações em cada apontamento.

#### Scenario: Transferir atividade
- **WHEN** o usuário altera categoria para outra existente sem violar unicidade ativa
- **THEN** a identidade, origem, estado e vínculos permanecem e a nova categoria é a classificação disponível ao histórico

#### Scenario: Alterar critério com histórico
- **WHEN** uma atividade com apontamentos de teste muda de Duration para Frequency ou no sentido inverso
- **THEN** os mesmos instantes, identidades e vínculos de execução permanecem inalterados
- **AND** o novo critério fica disponível para interpretação futura sem relatório implementado nesta entrega

### Requirement: Preservar modalidade e restringir flexibilidade
A modalidade Time Block/Daily Task SHALL ser imutável após cadastro, inclusive em comandos diretos. Fixed/Flexible SHALL ser alterável somente em Time Block sem planejamentos associados, incluindo configurações históricas. Dados incompatíveis MUST ser rejeitados sem perda de vínculos.

#### Scenario: Tentar trocar modalidade após cadastro
- **WHEN** uma edição solicita Time Block para Daily Task ou o inverso
- **THEN** a alteração é impedida mesmo sem apontamentos
- **AND** a interface orienta excluir e recriar quando permitido ou concluir e criar outra relacionada quando houver histórico

#### Scenario: Alterar flexibilidade com ou sem planejamento
- **WHEN** uma edição solicita mudar Fixed/Flexible
- **THEN** a mudança é permitida somente se não existir planejamento associado
- **AND** presença de planejamento histórico também impede a mudança

### Requirement: Concluir atividade elegível sem eliminar histórico
O sistema SHALL concluir atividade Active somente sem apontamento aberto nem compromisso individual futuro não resolvido. SHALL preservar fatos históricos e registrar o instante de conclusão, disponível para encerrar projeções futuras de recorrências. Conclusão MUST NOT cancelar ou apagar compromissos individuais silenciosamente.

#### Scenario: Concluir atividade elegível
- **WHEN** o usuário confirma conclusão sem impedimentos
- **THEN** a atividade passa a Completed mantendo identidade, origem e histórico
- **AND** seu instante de conclusão fica disponível ao futuro projetor de recorrências

#### Scenario: Bloquear conclusão com execução aberta
- **WHEN** há apontamento sem término associado à atividade
- **THEN** a conclusão é impedida e indica a necessidade de finalizar a execução, sem inferir check-out

#### Scenario: Bloquear compromisso individual futuro
- **WHEN** o contrato de dependências informa compromisso individual futuro não resolvido
- **THEN** a conclusão é impedida e solicita resolução prévia
- **AND** uma recorrência futura somente virtual não é, por si, esse impedimento

### Requirement: Reativar e preservar os períodos de conclusão
O sistema SHALL reativar atividade Completed preservando identidade, vínculos e os períodos anteriores de conclusão. SHALL verificar unicidade ativa antes de reativar. O estado Completed SHALL impedir novos planejamentos e apontamentos pelos contratos de admissão, preservando correções de fatos históricos já existentes.

#### Scenario: Reativar sem colisão
- **WHEN** o usuário confirma reativação sem outra atividade Active equivalente na mesma categoria
- **THEN** a atividade retorna a Active com a mesma identidade e o intervalo de conclusão anterior permanece recuperável
- **AND** ciclos posteriores de conclusão e reativação não reescrevem os anteriores

#### Scenario: Reativar com colisão de nome
- **WHEN** outra atividade Active equivalente ocupa a mesma categoria
- **THEN** a reativação é rejeitada e permite corrigir nome ou categoria antes de tentar novamente

#### Scenario: Admitir novas operações somente quando Active
- **WHEN** um contrato de novo planejamento ou apontamento recebe atividade Completed
- **THEN** rejeita a nova operação até reativação
- **AND** a consulta e correção de um fato histórico existente não são impedidas somente pelo estado atual

### Requirement: Criar atividade independente com origem explícita
O sistema SHALL permitir criar nova atividade a partir de Completed mediante revisão dos campos cadastrais. SHALL gerar identidade nova, estado Active e referência à origem, permitindo escolher outra modalidade antes da confirmação. Origem MUST ser existente, não excluída e acíclica; nomes iguais MUST NOT criar associação implícita.

#### Scenario: Criar a partir de concluída
- **WHEN** o usuário revisa e confirma uma nova atividade a partir de Completed
- **THEN** o novo cadastro possui identidade própria e origem explícita, sem copiar apontamentos ou planejamentos
- **AND** o cadastro de origem permanece inalterado

#### Scenario: Proteger origem de referência inválida
- **WHEN** a origem foi excluída, não existe ou a alteração produziria ciclo
- **THEN** a operação é rejeitada e nenhum vínculo parcial é persistido

### Requirement: Excluir atividade somente sem vínculos protegidos
O sistema SHALL impedir exclusão de atividade com apontamentos ou outros vínculos preservados, incluindo planejamento, exceção ou outra atividade que a referencie como origem. Sem esses vínculos, SHALL permitir exclusão mediante confirmação explícita, preservando tombstone. MUST NOT excluir em cascata nem remover referências silenciosamente.

#### Scenario: Excluir atividade sem vínculos
- **WHEN** o usuário confirma exclusão de uma atividade sem apontamentos ou dependências protegidas
- **THEN** ela deixa de ser utilizável e sua exclusão permanece durável e sincronizável
- **AND** cancelar a confirmação não altera dados nem fila

#### Scenario: Impedir descarte de histórico ou origem
- **WHEN** existe apontamento finalizado/aberto, vínculo de planejamento/exceção ou atividade derivada referenciando o cadastro
- **THEN** a exclusão é bloqueada e informa os impedimentos conhecidos
- **AND** não remove os registros vinculados

### Requirement: Persistir comandos válidos com revisão e isolamento
O sistema SHALL executar cada comando cadastral sobre leitura consistente da conta validada, preservando campos não alterados e dados/fila na mesma transação. Revisão obsoleta dos dados, falha local, incompatibilidade ou conflito MUST NOT confirmar a edição. Sem Drive, dados locais inicializados SHALL continuar utilizáveis; pendências SHALL sobreviver ao refresh.

#### Scenario: Salvar sem autorização Drive
- **WHEN** a conta válida possui armazenamento local inicializado e salva categoria ou atividade sem Drive disponível
- **THEN** a alteração fica salva neste dispositivo e pendente, retornando após recarregar com a mesma conta
- **AND** reconexão permite confirmação remota distinta e recuperação sequencial no segundo dispositivo

#### Scenario: Alteração concorrente ao formulário
- **WHEN** dados ou dependências mudam após a leitura usada pelo formulário
- **THEN** a confirmação obsoleta é rejeitada sem sobrescrever o estado atual
- **AND** os dados digitados permanecem disponíveis para revisão, sem reaplicar automaticamente exclusão ou conclusão

#### Scenario: Confirmar edição sem diferença
- **WHEN** o usuário confirma formulário cujo resultado normalizado é igual ao cadastro atual
- **THEN** nenhuma nova alteração pendente ou escrita remota é criada

#### Scenario: Falha local ou troca de conta
- **WHEN** a transação falha ou a identidade muda durante o comando
- **THEN** não há confirmação de salvamento parcial nem publicação da resposta na conta nova
- **AND** formulários e dados da conta anterior deixam de ser exibidos

#### Scenario: Conflito de unicidade durante reconciliação
- **WHEN** dispositivos criam identidades diferentes com nomes incompatíveis após mescla
- **THEN** o estado inválido não é publicado e as versões ficam preservadas para resolução explícita

#### Scenario: Abrir antes da inicialização
- **WHEN** não existe documento local inicializado ou sua compatibilidade não pode ser verificada
- **THEN** a interface informa como ativar ou recuperar o armazenamento e impede comandos sem base utilizável
- **AND** não cria documento ou autorização silenciosamente

#### Scenario: Confirmar envio anterior com formulário aberto
- **WHEN** a revisão local avança somente para confirmar sincronização, sem mudar documento ou registros da base do formulário
- **THEN** o cadastro pode ser salvo sem falsa rejeição por obsolescência
- **AND** a comparação transacional continua rejeitando mudanças reais nos registros ou no documento

### Requirement: Oferecer gerenciamento acessível no módulo privado
O sistema SHALL oferecer listagem de atividades por estado e categoria, gerenciamento de categorias e formulários com erros e confirmações acessíveis em computador e celular. SHALL mostrar categorias pelos nomes, critérios e modalidade em linguagem compreensível. Cancelar um formulário MUST NOT persistir. A UI MUST distinguir falha local de espera ou falha remota.

#### Scenario: Consultar e gerenciar catálogo
- **WHEN** o usuário abre o gerenciamento com catálogo disponível
- **THEN** vê inicialmente atividades Active e pode consultar Completed, filtrar por categoria e acessar ações permitidas
- **AND** catálogo vazio orienta criar categoria e atividade sem dados fictícios

#### Scenario: Operar com teclado ou celular
- **WHEN** o usuário abre, preenche, cancela ou confirma formulários por teclado ou toque
- **THEN** encontra rótulos, foco visível, erros associados e confirmação de exclusão/conclusão com retorno de foco
- **AND** os temas permanecem legíveis e a página não exige rolagem horizontal

#### Scenario: Salvar enquanto o Drive falha
- **WHEN** uma alteração cadastral foi confirmada localmente mas a sincronização falha
- **THEN** o cadastro continua na listagem com indicação de pendência e recuperação aplicável
- **AND** a interface não solicita cadastrar novamente nem afirma confirmação remota

### Requirement: Paginar tabelas cadastrais em páginas próprias
O sistema SHALL separar Atividades, Categorias e Sincronização em páginas privadas acessíveis por submenu. Categorias e Atividades SHALL oferecer tabela, busca por nome, ações e paginação de 20 registros após filtrar. SHALL exibir total e limites de página; filtros SHALL retornar à primeira página. A disposição mobile MUST manter rótulos e ações sem overflow da página.

#### Scenario: Paginar e filtrar catálogo
- **WHEN** existem 21 registros compatíveis com os filtros
- **THEN** a primeira página mostra 20 e a segunda mostra um, com navegação limitada e total 21
- **AND** aplicar busca retorna à primeira página com total filtrado

#### Scenario: Acessar página específica
- **WHEN** o usuário autenticado abre ou recarrega uma página cadastral ou Sincronização
- **THEN** a página preserva sua função e submenu ativo sem exibir os painéis das outras páginas
- **AND** acesso sem sessão válida segue a proteção das rotas privadas
