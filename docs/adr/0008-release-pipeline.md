# ADR-0008 — Release da aplicação por PR e artefato rastreável

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

O projeto precisa validar a alteração antes do merge e identificar exatamente o pacote publicado, sem escrever versões na branch protegida ou substituir tags. Homologação do usuário é distinta de CI e deploy bem-sucedidos.

## Decisão

Desenvolver em `dev` e entregar por PR para `main`; o titular realiza o merge. Dev valida origem, lockfile, lint, tipos, testes, versão, build e navegador, sem publicar. A versão da aplicação é aprovada em planejamento e alinhada entre manifesto, lockfile e changes selecionadas em `.release.json`.

Na publicação da aplicação, Prod revalida o commit final, gera um artefato único, cria `v<versão>` no mesmo SHA e publica aquele artefato no Pages. A existência da tag no mesmo SHA permite reexecução; SHA diferente causa falha. Recuperação manual resolve uma tag existente, verifica versão/ancestralidade e republica sem movê-la.

Permissões de escrita são limitadas por job, produção tem controle de concorrência e verifica se entregas automáticas ficaram obsoletas. Verificação real do site compara versão, SHA e navegação. Evidências registram resultado técnico; homologação exige declaração explícita do titular.

## Alternativas registradas

Gatilho de deploy por uma tag criada pelo próprio `GITHUB_TOKEN` e incremento de versão por bot foram descartados. O workflow de produção não cria commits de versão em `main`. Não se usa HTTP 200 isolado como comprovação do pacote.

## Consequências

- Tag, commit, artefato e versão pública são rastreáveis; tag criada não comprova deploy concluído.
- Reexecutar após falha não exige mover tag ou gerar outro commit de release.
- Checks obrigatórios e proteção do ambiente precisam estar configurados no GitHub; os arquivos não comprovam seu estado ativo.
- Republicar frontend anterior não restaura dados e pode ser inadequado se o algoritmo antigo não entende tipos/identidades atuais.
- Entregas documentais têm identificação separada, vinculada à versão descrita, sem incrementar ou publicar a aplicação; sua regra específica consta no [índice](../README.md).

## Evidências

- [Design de entrega](../../openspec/changes/archive/2026-11-06-add-modular-shell/design.md), [AGENTS.md](../../AGENTS.md).
- [Workflow Dev](../../.github/workflows/dev.yml), [Workflow Prod](../../.github/workflows/prod.yml), [validação de release](../../scripts/release.mjs), [tag](../../scripts/tag.mjs), [publicação 0.6.2](../releases/0.6.2.md).
