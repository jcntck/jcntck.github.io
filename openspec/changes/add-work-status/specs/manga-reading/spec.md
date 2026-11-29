# Spec Delta

## ADDED Requirements

### Requirement: Registrar o progresso pessoal da leitura
O módulo SHALL permitir escolher Em andamento ou Concluída no cadastro e na edição. A escolha SHALL representar o progresso pessoal do leitor e permitir retornar a Em andamento. Alterar somente o progresso MUST preservar UUID, capítulo e data de leitura, preparando uma alteração local manual com nova data técnica de edição.

#### Scenario: Concluir e retomar uma leitura
- **WHEN** o leitor marca uma obra como Concluída, salva e depois a retorna para Em andamento
- **THEN** a biblioteca identifica o progresso escolhido junto ao título e preserva o capítulo e a data de leitura
- **AND** cada edição fica pendente até sincronização explícita, sem inferir situação da publicação

#### Scenario: Persistir e recuperar a conclusão
- **WHEN** o leitor salva uma conclusão com cache gravável, recarrega e depois sincroniza
- **THEN** encontra a escolha restaurada na mesma conta e confirmada no Drive somente após releitura bem-sucedida
- **AND** uma falha mantém a escolha local recuperável e não anuncia confirmação remota

### Requirement: Aceitar obras anteriores sem progresso declarado
Registros sem progresso SHALL ser tratados como Em andamento ao consultar, filtrar ou editar, sem alteração automática de datas, pendências ou dados remotos. Novos cadastros SHALL iniciar no progresso da aba ativa, com opção de alterá-lo. Valores de progresso presentes e incompatíveis MUST bloquear edição da seção sem substituir a biblioteca por vazio.

#### Scenario: Abrir uma biblioteca antiga
- **WHEN** uma biblioteca válida contém obras sem progresso declarado
- **THEN** essas obras aparecem como Em andamento e permanecem disponíveis para edição
- **AND** carregar e filtrar não cria operações nem renova updatedAt

#### Scenario: Receber valor incompatível
- **WHEN** cache ou Drive contém um progresso declarado fora dos valores aceitos
- **THEN** a interface informa incompatibilidade e preserva os dados e pendências, bloqueando a edição da seção

### Requirement: Dividir a biblioteca em abas de progresso
A biblioteca SHALL oferecer duas abas acessíveis, Em andamento e Concluídas, abrindo inicialmente Em andamento. A aba ativa SHALL combinar com busca, tipo e ordem antes de paginar com capacidade próxima de 12 obras e linhas completas. Trocar a aba SHALL reiniciar a primeira página sem chamadas Drive ou novas pendências. Os totais exibidos MUST distinguir resultados da aba e coleção completa.

#### Scenario: Combinar abas com busca e paginação
- **WHEN** o leitor abre a aba Concluídas e pesquisa um título em uma biblioteca paginada
- **THEN** vê somente conclusões correspondentes à busca e ao tipo selecionado, na ordem escolhida, a partir da primeira página
- **AND** alternar abas e filtros não modifica os registros nem a fila

#### Scenario: Salvar uma obra que muda de aba
- **WHEN** o leitor altera o progresso de uma obra e salva
- **THEN** a interface abre a aba correspondente, limpa a busca e filtros que impedem sua visualização e abre a página da obra com foco nela
- **AND** a interface diferencia ausência de resultado, aba vazia e biblioteca sem obras

#### Scenario: Alternar abas pelo teclado
- **WHEN** o leitor percorre e seleciona as abas por teclado
- **THEN** identifica qual aba está selecionada e alcança seu conteúdo com foco e associação acessíveis
- **AND** cada aba informa sua quantidade de obras sem depender apenas de cor
