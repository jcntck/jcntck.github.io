# Proposal

## Why

O titular quer distinguir leituras concluídas de leituras em andamento na [issue #8](https://github.com/jcntck/jcntck.github.io/issues/8). O modelo atual guarda capítulo e datas, mas não registra o progresso pessoal de conclusão.

## Version

`0.6.2`

Incremento minor solicitado pelo titular sobre `0.5.6`, na mesma entrega de `fix-drive-sync-experience` e `add-work-types-and-card-details`.

## What Changes

- Incluir progresso pessoal Em andamento/Concluída no cadastro e na edição, permitindo reabrir uma leitura.
- Dividir a biblioteca única em duas abas, Em andamento e Concluídas, abrindo inicialmente Em andamento e identificando o progresso junto ao título.
- Tratar registros anteriores sem status como Em andamento, sem gravação ou alteração de data ao carregar.
- Combinar a aba ativa com busca, ordem, paginação e futuro filtro Comics/Novel; preservar salvamento local e envio manual. Salvar abre a aba correspondente à obra.
- Manter capítulo e data ao mudar apenas o progresso; não inferir estado de publicação ou capítulos novos.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `manga-reading`: progresso pessoal, compatibilidade de dados e abas locais de conclusão.

## Impact

Afeta modelo/validação, formulário, `visibleReadings`, paginação, resumo e `ReadingCard`. Usa `modules.mangas`, UUID e `updatedAt` existentes, sem criar outra biblioteca ou fila. Novos testes cobrem legado, troca de progresso, filtros e round trip no cache/Drive.

Implementar em `dev` após o fluxo de sincronização e antes dos detalhes de tipo/card. Entregar as três changes em `0.6.2`, alinhando pacote/lockfile e seleção de release. Abrir PR `dev` → `main` assim que implementação e checks locais terminarem, com instruções de teste; correções do titular incrementam patch de toda a entrega. O titular faz o merge; o workflow de produção valida, cria tag e publica, sem commits de versão na main. Registrar evidências e homologação.

## Patch 0.6.1

Revisão no PR #9: paginação alinhada às colunas medidas da biblioteca, com capacidade arredondada para linhas completas e preservação da obra de referência ao redimensionar. Versão inicial aprovada: 0.6.0; patch preparado: 0.6.1, incorporado à 0.6.2 sem entrega intermediária.

## Patch 0.6.2

Nova revisão no mesmo ciclo: Progresso da leitura e Tipo de obra usam grupos de rádio acessíveis no formulário. Inclui a paginação responsiva preparada na 0.6.1, sem publicação intermediária.
