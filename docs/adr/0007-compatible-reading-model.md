# ADR-0007 — Evolução compatível de uma coleção de leituras

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

A biblioteca existente precisava representar progresso pessoal e distinguir Comics/Novels, mantendo registros, cache, rotas e dados antigos. A apresentação também precisava organizar a coleção sem aumentar chamadas Drive.

## Decisão

Manter `schemaVersion: 1`, `modules.mangas` e rota `/mangas`. Adicionar campos opcionais validados: `readingStatus` (`in-progress | completed`) e `workType` (`comics | novel`). Ausência significa Em andamento e Comics, por projeção de leitura; não migrar a coleção ao carregar.

Salvar grava escolhas explícitas e atualiza o registro, preservando UUID e dados compatíveis. Separar progresso em abas e aplicar tipo, busca, ordem e paginação localmente. Usar largura real da seção para uma a cinco colunas e capacidade de 12 ou 15 obras. Remover edição de `scanName` sem apagar legado ao consultar; mudança/remoção da URL elimina o nome antigo.

## Alternativas registradas

Coleções/seções distintas duplicariam sincronização e movimento entre tipos. Migração em massa ao carregar produziria escritas sem ação do leitor. Inferir conclusão pelo capítulo exigiria informação de publicação que o hub não possui. Apagar nomes de scan ao carregar seria destrutivo sem necessidade.

## Consequências

- Dados antigos continuam legíveis, sem renovação artificial de `updatedAt`.
- Novels antigas sem tipo precisam de correção manual; o hub não tenta adivinhar.
- Layout, abas e filtros não alteram a biblioteca ou consomem requisições Drive.
- Compatibilidade do envelope não garante compatibilidade semântica com clientes antigos; o algoritmo de identidade também evoluiu.
- Leitura de campos extras é preservada, mas novos valores desconhecidos de enums são incompatíveis e bloqueiam a seção.

## Evidências

- [Design de progresso](../../openspec/changes/archive/2026-11-29-add-work-status/design.md).
- [Design de tipos e revisão responsiva](../../openspec/changes/archive/2026-11-29-add-work-types-and-card-details/design.md).
- [Modelo](../../src/modules/mangas/model.ts), [projeções](../../src/modules/mangas/view.ts), [layout](../../src/modules/mangas/useReadingLayout.ts), [página](../../src/modules/mangas/MangasPage.tsx).
