# Design

## Context

Ver [proposal.md](proposal.md). `Manga` armazena propriedades JSON extensíveis, `updateReading()` preserva extras e `mergeMangas()` escolhe registros completos por `updatedAt`. `MangasPage` concentra formulário, busca, ordenação e página; `visibleReadings()` filtra antes de `readingPage()` recortar 12 obras. Não existe progresso de leitura nem abas atualmente.

Esta change segue `fix-drive-sync-experience` e antecede `add-work-types-and-card-details`. As três integram `0.6.0`, com requisitos complementares em `manga-reading`: esta adiciona progresso e abas; a terceira atualiza a composição dos cards e acrescenta tipo.

## Goals / Non-Goals

**Goals:** adicionar progresso compatível com legado e navegar por duas abas sem duplicar coleção, fila ou rota.

**Non-Goals:** estado de publicação, detecção do último capítulo lançado, histórico de conclusões ou conclusão automática por número de capítulo.

## Decisions

### 1. Progresso opcional com padrão de leitura

Adicionar `readingStatus?: 'in-progress' | 'completed'` ao registro e aos campos do formulário. Usar uma função de projeção para ausência equivaler a `in-progress`; novos cadastros recebem inicialmente o progresso da aba ativa, com opção de alterá-lo. `readSection()` valida valores presentes. Carregar dados antigos não materializa o campo, não renova `updatedAt` e não cria pendência.

Ao salvar uma edição, `updateReading()` grava a escolha explícita, preservando UUID, capítulo, data, tipo e propriedades compatíveis. A troca de status não equivale a uma nova leitura. A mescla continua usando o registro completo vencedor, incluindo status; não introduzir mescla independente por campo que poderia construir combinações nunca salvas.

Alternativas descartadas: migrar toda a coleção ao carregar (geraria escritas sem ação do leitor) ou inferir conclusão pelo capítulo (o hub não conhece a publicação).

### 2. Duas abas na biblioteca existente

Usar abas Em andamento e Concluídas, com Em andamento inicialmente. A aba é estado de apresentação local; não criar seções ou rotas separadas nem uma terceira aba Todas. Mostrar quantidade global de cada progresso no rótulo da aba, antes de busca/tipo; informar separadamente o total filtrado no conteúdo. Manter o resumo global existente sem confundi-lo com o total da aba.

Implementar `tablist`, `tab`, `tabpanel`, IDs associados e seleção/foco por teclado com roving tabindex, setas e Home/End. A seleção muda o painel e volta à página 1; busca, tipo e ordem permanecem. O foco permanece na aba durante navegação de abas; ações de paginação continuam focando o título da biblioteca.

Alternativa descartada: seletor Todas/Em andamento/Concluídas. O titular pediu explicitamente a divisão em abas por progresso.

### 3. Filtrar uma única coleção antes de paginar

Ampliar a projeção de `visibleReadings()` para aceitar progresso e, na change seguinte, tipo. Ordem da projeção: progresso ativo, tipo, busca, ordenação e paginação. Busca, filtros e aba não preparam operações nem consultam Drive. Distinguir coleção vazia, aba sem obras e busca/tipo sem resultado; uma aba vazia oferece cadastrar uma obra com o progresso daquela aba.

Ao salvar cadastro/edição, abrir a aba do registro, limpar a busca conforme o comportamento atual e limpar apenas o filtro de tipo que o esconderia. Calcular a página na coleção resultante e focar o título da obra. Ao excluir, limitar a página e preservar a aba ativa; se não houver obra restante, focar o título da biblioteca.

### 4. Identificar o progresso sem disputar cantos da capa

Mostrar Em andamento/Concluída em texto junto ao título. Os cantos inferiores ficam reservados a tipo e capítulo da terceira change. Não usar somente cor nem remover as informações existentes de última leitura de obras concluídas.

## Risks / Trade-offs

- [Obra some ao concluir] → salvar muda para a aba correspondente e posiciona página/foco.
- [Legado parecer concluído sem escolha] → ausência sempre significa Em andamento; essa premissa fica explícita na entrega.
- [Totais inconsistentes com filtros] → contar cada aba a partir da coleção completa e informar resultados filtrados separadamente.
- [Abas inacessíveis] → testes por teclado, seleção e associação do painel; verificar celular e ambos os temas.

## Migration Plan

Manter envelope `schemaVersion: 1`, `modules.mangas` e cache existentes. Testar round trip sem status, com status, outros módulos e propriedades extras. Documentar o novo campo no contrato de armazenamento na implementação.

Na entrega conjunta em `dev`, alinhar pacote, lockfile, três propostas e seleção de release a `0.6.0`; abrir PR `dev` → `main` após implementação/checks locais e fornecer roteiro de teste das abas. Fixes posteriores incrementam patch de toda a entrega. O titular faz o merge; CI valida o PR e produção valida o merge, cria tag e publica no mesmo workflow, sem commits de incremento na main. Conferir versão pública/tag/commit e registrar homologação. Correções ou reversões seguem `dev` e novo PR, sem apagar o campo ou mover tags.
