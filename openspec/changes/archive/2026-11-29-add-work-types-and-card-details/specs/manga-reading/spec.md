# Spec Delta

## MODIFIED Requirements

### Requirement: Listar a biblioteca com estado vazio
O sistema SHALL listar as obras com capa, título, tipo, último capítulo e indicador de sincronização. Último capítulo, data da leitura em formato brasileiro, nomes alternativos e tempo decorrido em português SHALL aparecer no formulário de edição. Uma biblioteca sem obras SHALL apresentar indicação de vazio e ação de cadastro.

#### Scenario: Biblioteca carregada
- **WHEN** uma biblioteca com obras termina de carregar
- **THEN** cada card apresenta capa, título, tags de última leitura, tipo e capítulo, progresso pessoal e estado local/remoto, com detalhes acessíveis pela edição

#### Scenario: Biblioteca vazia
- **WHEN** uma biblioteca válida sem obras termina de carregar
- **THEN** o sistema informa que ainda não há mangás cadastrados e oferece cadastrar o primeiro

### Requirement: Registrar o link da scan
O módulo SHALL permitir incluir, alterar e remover somente o link opcional HTTP/HTTPS absoluto da scan, sem credenciais na URL. Nome da scan MUST NOT aparecer como campo de cadastro/edição. O link SHALL usar o hostname como identificação e abrir em nova aba sem token Drive ou referenciador. Registros anteriores com ou sem scanName MUST permanecer compatíveis, preservando o nome legado enquanto o link for mantido.

#### Scenario: Incluir e remover a scan
- **WHEN** o leitor prepara uma obra com um link válido e depois solicita Sincronizar
- **THEN** o endereço é preservado junto à obra e seu hostname identifica a ação de leitura
- **AND** esvaziar o endereço em nova edição remove o link e o nome associado sem alterar a data implicitamente

#### Scenario: URL inválida
- **WHEN** o leitor informa URL relativa, protocolo executável ou credenciais no link
- **THEN** o formulário aponta o erro e mantém os demais campos sem preparar ou enviar a alteração

#### Scenario: Editar uma obra antiga com nome de scan
- **WHEN** o leitor abre uma obra que contém scanName e salva uma correção de capítulo
- **THEN** não encontra o campo de nome, a ação de leitura usa o hostname e os dados legados compatíveis são preservados
- **AND** remover o link remove também o nome associado, sem alteração implícita da data de leitura


### Requirement: Abrir a scan sem consultar disponibilidade
O módulo MUST apenas apresentar o link da scan e seu hostname para abertura pelo leitor; essa regra não impede exibir a URL escolhida explicitamente no campo separado de capa como imagem. MUST NOT executar verificações HTTP, fetch, HEAD ou polling da scan ao abrir o módulo, salvar, buscar, ordenar ou interagir com a lista.

#### Scenario: Consultar a origem da leitura
- **WHEN** o leitor consulta a biblioteca com scan cadastrada
- **THEN** encontra um link identificado pelo hostname e pode abri-lo em nova aba
- **AND** a aplicação não solicita o endereço da scan nem mostra controle ou estado de verificação

### Requirement: Destacar capas em cards verticais
A biblioteca SHALL usar grade responsiva com capa dominante 2:3, título e progresso pessoal. A capa SHALL mostrar última leitura no canto superior esquerdo, sincronização no superior direito, tipo no inferior esquerdo e capítulo no inferior direito. Outros detalhes SHALL permanecer no modal. A grade SHALL ter múltiplas colunas em computador, duas em celular e uma em telas muito estreitas, sem controles cortados ou rolagem horizontal.

#### Scenario: Consultar a coleção em grade
- **WHEN** o leitor abre a biblioteca em computador ou celular
- **THEN** encontra cards verticais com imagens em destaque, título, progresso e tags de tipo/capítulo, com ações disponíveis por hover, foco ou toque
- **AND** cada capa mantém espaço reservado e proporção consistente ao carregar, falhar ou estar ausente

#### Scenario: Preservar os fluxos na nova composição
- **WHEN** o leitor busca, ordena, pagina ou edita na grade
- **THEN** mantém os comportamentos existentes, incluindo página/foco após salvar e sincronização exclusivamente manual
- **AND** nomes longos, rodapés e estados permanecem legíveis com teclado e movimento reduzido

#### Scenario: Exibir ações nos dois temas
- **WHEN** o leitor consulta uma obra com ou sem capa/scan nos temas claro e escuro
- **THEN** identifica o estado local/remoto pelo ícone acessível no canto superior direito e revela as ações Editar e Excluir sobre a capa
- **AND** o modal apresenta os dados completos com texto legível, sem depender apenas de cor nem indicar atraso

#### Scenario: Consultar o capítulo sem abrir o formulário
- **WHEN** a obra tem capítulo 1130, 12.5 ou Extra 1
- **THEN** a tag inferior direita mostra esse valor como texto, com identificação acessível do último capítulo lido
- **AND** valores extensos continuam acessíveis integralmente sem sobrepor a tag Comics/Novel nem os controles


### Requirement: Revelar ações sobre a capa
O card SHALL mostrar capa, título, progresso, tags de última leitura/tipo/capítulo e sincronização no canto superior direito, amarelo para pendência e check verde para confirmação. Hover, foco ou toque SHALL revelar sobreposição com escurecimento e ícones Editar, Excluir e scan quando houver URL. As ações MUST funcionar por teclado, acompanhar os temas claro/escuro e respeitar movimento reduzido; tags MUST NOT interceptar suas áreas de clique.

#### Scenario: Acionar no celular
- **WHEN** o leitor toca a capa
- **THEN** as ações aparecem com o mesmo efeito visual do computador e podem ser acionadas sem navegar pela imagem

### Requirement: Compartilhar modal de cadastro e edição
Cadastro e edição SHALL usar o mesmo formulário em modal acessível, com campos suportados, incluindo tipo e progresso, sem Nome da scan, e, na edição, data, tempo completo e opção de excluir. Escape e fechar SHALL descartar somente o formulário não salvo e devolver foco. Salvar SHALL preservar o fluxo manual e foco na obra; excluir SHALL exigir confirmação antes da remoção.

#### Scenario: Excluir pela edição
- **WHEN** o leitor abre Editar e escolhe Excluir obra
- **THEN** pode cancelar e permanecer no modal, ou confirmar e retornar à biblioteca com remoção pendente

### Requirement: Escolher a cópia com atualização mais recente
A sincronização SHALL unir obras de cache/fila e Drive por UUID ou combinação de tipo e título normalizado, usando updatedAt individual: local vence se posterior; remoto vence empate. A data global MUST NOT descartar obras exclusivas. Exclusões datadas SHALL vencer registros anteriores ou empatados. Consultar/restaurar MUST NOT renovar datas. Envio MUST preservar outras seções e recuperar gravações confirmadas sem duplicação.

#### Scenario: Atualização local mais recente
- **WHEN** uma obra local tem edição posterior à mesma obra remota e o leitor solicita Sincronizar
- **THEN** a versão local da obra integra a união das bibliotecas preservando títulos exclusivos e demais seções, confirmada por releitura
- **AND** apenas conectar ou consultar não envia essa pendência

#### Scenario: Atualização remota mais recente ou empatada
- **WHEN** a mesma obra do Drive é mais recente ou tem a mesma data da edição local
- **THEN** a leitura/sincronização adota a versão remota dessa obra no cache sem descartar obras exclusivas; somente a união ainda ausente do Drive fica pendente de envio
- **AND** refresh posterior mantém a cópia escolhida sem precisar reler o Drive

#### Scenario: Preservar adaptações homônimas e suas exclusões
- **WHEN** a coleção contém Comics e Novel com o mesmo título e UUIDs diferentes e uma delas é excluída
- **THEN** a mescla preserva a outra obra e resolve a exclusão pelo UUID ou mesmo tipo e título
- **AND** registros e exclusões antigos sem tipo equivalem a Comics, sem excluir uma Novel homônima de UUID diferente


### Requirement: Paginar a biblioteca localmente
O módulo SHALL paginar após filtros/ordem com capacidade igual ao menor múltiplo das colunas que alcance 12 obras. Grid e paginação SHALL usar a largura disponível, inclusive ao recolher o menu. Navegar MUST NOT consultar Drive ou alterar dados. Filtros/ordem SHALL reiniciar a página; salvar SHALL revelar e focar a obra. Redimensionar SHALL manter visível a obra de referência, sem roubar foco. A última página SHALL aceitar sobra com cards do mesmo tamanho.

#### Scenario: Biblioteca com 126 obras
- **WHEN** o leitor carrega 126 obras com até quatro colunas
- **THEN** vê no máximo 12 registros por página, 11 páginas no total e 6 registros na última
- **AND** apenas as imagens da página exibida são montadas e navegar não faz chamadas Drive

#### Scenario: Filtrar ou salvar fora da primeira página
- **WHEN** o leitor busca/ordena ou salva uma obra em uma biblioteca paginada
- **THEN** a busca/ordenação abre a primeira página e salvar abre a página da obra, fecha o formulário e move o foco para ela
- **AND** os dados e a ordenação persistida permanecem intactos até edição explícita

#### Scenario: Completar as linhas em cinco colunas
- **WHEN** a biblioteca tem cinco colunas e 126 obras
- **THEN** cada página intermediária mostra 15 obras em três linhas completas, com nove páginas e seis obras na última
- **AND** a sobra da última página permanece alinhada à esquerda, sem duplicar obras ou esticar cards

#### Scenario: Redimensionar e recolher o menu
- **WHEN** a largura da biblioteca muda ao redimensionar a janela ou abrir e recolher o menu
- **THEN** grid e paginação compartilham a nova quantidade de colunas e a obra de referência continua na página exibida
- **AND** ordem, filtros, foco e pendências são preservados sem chamadas Drive


## ADDED Requirements

### Requirement: Classificar obras como Comics ou Novel
O módulo SHALL permitir selecionar Comics ou Novel no cadastro e na edição e mostrar o tipo no card. Comics SHALL abranger as obras ilustradas, incluindo mangás e manhwas. Ausência do campo SHALL equivaler a Comics sem gravação ao consultar. Alterar somente o tipo SHALL preservar UUID, progresso, capítulo e data de leitura, preparando atualização manual. Tipos presentes incompatíveis MUST bloquear edição sem substituir dados por vazio.

#### Scenario: Cadastrar e reclassificar
- **WHEN** o leitor cadastra uma Novel ou altera uma obra de Comics para Novel
- **THEN** vê a tag Novel na mesma biblioteca e a escolha permanece no cache e após sincronização confirmada
- **AND** não é criada cópia da obra nem outro módulo, e as datas de leitura são preservadas

#### Scenario: Ler dados anteriores sem tipo
- **WHEN** uma coleção anterior é carregada sem campo de tipo nas obras
- **THEN** as obras exibem Comics e continuam editáveis sem criar migração ou renovar datas técnicas
- **AND** um tipo presente incompatível gera erro recuperável sem apagamento da coleção

### Requirement: Filtrar o tipo dentro de cada aba de progresso
Cada aba de progresso SHALL oferecer filtro Todos, Comics ou Novel, inicialmente Todos. O filtro SHALL combinar com busca e ordem antes da paginação local com linhas completas e capacidade próxima de 12 obras. Trocar tipo ou aba SHALL reiniciar a primeira página sem chamadas Drive ou pendências; trocar aba SHALL manter busca, tipo e ordem. Salvar SHALL revelar a obra na aba e página correspondentes, limpar a busca e limpar o filtro de tipo somente se ele ocultar a obra.

#### Scenario: Combinar Novel com leituras concluídas
- **WHEN** o leitor abre Concluídas, seleciona Novel e busca um título
- **THEN** encontra somente Novels concluídas correspondentes, com quantidade filtrada correta
- **AND** limpar tipo e busca não muda de aba nem altera qualquer registro

#### Scenario: Reclassificar a obra filtrada
- **WHEN** o leitor altera Comics para Novel com o filtro Comics ativo e salva
- **THEN** a interface limpa o filtro impeditivo, mantém a aba do progresso da obra e alcança seu card na página correta
- **AND** nenhuma alteração é enviada ao Drive sem Sincronizar

### Requirement: Escolher tipo e progresso por rádio
O formulário SHALL apresentar Progresso da leitura e Tipo de obra como grupos de rádio identificados por legendas, com uma opção selecionada em cada grupo. As escolhas SHALL ser acessíveis por teclado e manter o mesmo salvamento manual. O filtro de tipo da biblioteca SHALL permanecer independente.

#### Scenario: Alterar escolhas no formulário
- **WHEN** o leitor abre cadastro ou edição e escolhe Concluída ou Novel por rádio
- **THEN** a seleção fica explícita no respectivo grupo e é preservada ao salvar, sem envio automático
- **AND** os campos não usam select nem alteram implicitamente capítulo e data
