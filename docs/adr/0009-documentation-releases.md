# ADR-0009 — Tags documentais vinculadas à aplicação

- Status: **Aceita pelo titular; implementada nesta entrega**.
- Decisão: 2026-12-25.
- Aplicação documentada: 0.6.2; primeira tag: `docs-v0.6.2`.

## Contexto

O titular solicitou documentação da arquitetura existente e determinou que esse trabalho não deve gerar uma entrega da aplicação. O workflow anterior publicava após qualquer push em `main`; reutilizar a versão 0.6.2 em outro commit falharia pela proteção da tag já publicada.

O titular escolheu tags documentais que acompanham a versão da aplicação para facilitar a identificação de defasagem.

## Decisão

Registrar versão documentada, revisão e commit de referência em `docs/release.json`. Uma alteração nesses metadados solicita a tag `docs-v<versão>` após merge pelo titular. A versão do código de referência deve corresponder aos metadados; criar tag exige também que a aplicação atual tenha essa versão. A revisão 1 não usa sufixo; novas entregas documentais da mesma aplicação usam `-r2`, `-r3` etc., conforme aprovação do titular.

Classificar o diff completo do push antes da publicação. Alterações isoladas em documentação, planejamento, seleção de changes e workflows/ferramentas de entrega não publicam a aplicação. Código, pacote, recursos e caminhos desconhecidos preservam o fluxo da aplicação. Um push misto pode solicitar ambos os fluxos. Recuperação manual continua explicitamente voltada à aplicação.

Não incrementar manifesto/lockfile para entrega somente documental. Tags existentes não são movidas; reexecução só reutiliza a tag no mesmo commit. Os checks de PR continuam ativos e a escrita de tag documental fica em um job próprio, sem permissões Pages.

## Alternativas discutidas

Uma versão documental independente, começando em `docs-v1.0.0`, e tags por data/SHA foram apresentadas. O titular preferiu vincular a tag à versão da aplicação documentada.

## Consequências

- `docs-v0.6.2` e `v0.6.2` identificam objetos diferentes: revisão documental e pacote da aplicação.
- Comparar versões facilita sinalizar defasagem, sem provar automaticamente que o conteúdo está correto.
- Atualizar uma evidência de release ou texto isolado não cria nova tag: a solicitação exige alteração dos metadados documentais.
- Uma tag documental não publica o site nem implica homologação de uma versão nova da aplicação.
- Nova revisão da mesma versão incrementa `revision` e cria uma tag com sufixo, nunca sobrescrevendo a anterior.

## Evidências

- Decisão do titular nesta conversa: “docs-v0.6.2 — acompanha a versão da aplicação documentada”.
- [Metadados](../release.json), [classificação](../../scripts/delivery.mjs), [validação/tag](../../scripts/docs-release.mjs), [workflow](../../.github/workflows/prod.yml), [instruções operacionais](../documentation-releases.md).
