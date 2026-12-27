## Why

A issue [#14 — Module Foundation](https://github.com/jcntck/jcntck.github.io/issues/14) aprova a entrada privada do Time Tracker no My Hub. Esta entrega estabelece acesso e apresentação reais antes das funcionalidades de persistência, atividades e execução do tempo.

Referências de produto: [visão e sequência de entregas](../../../../docs/product/time-tracker/README.md), [regras de negócio](../../../../docs/product/time-tracker/business-rules.md), [modelo conceitual](../../../../docs/product/time-tracker/domain-model.md) e [fluxos de usuário](../../../../docs/product/time-tracker/user-flows.md). Os fluxos UF-01 a UF-08 pertencem às próximas features; esta change disponibiliza somente a entrada e a página inicial do módulo.

## Version

`1.0.0`

Versão explicitamente aprovada pelo titular na issue #14. A aplicação atual permanece em 0.6.2 durante o planejamento.

## What Changes

- Registrar Time Tracker em `/#/time-tracker`, disponível na Home e Sidebar somente com identidade válida.
- Reutilizar Firebase Auth, proteção e restauração de rota, tema e navegação responsiva existentes; acesso independe da autorização Drive.
- Exibir página simples identificada como Time Tracker, com explicação honesta da etapa entregue, sem dados fictícios ou ações indisponíveis.
- Generalizar minimamente os cards da Home a partir do registro de módulos, preservando Mangás e mantendo Conexão como ferramenta de navegação.
- Cobrir navegação, acesso e regressão com Vitest e Playwright.

Fora do escopo: persistência/sincronização (#15), atividades (#13), planejamento (#16), calendário (#17), apontamentos (#18), ações rápidas (#19), análises (#20), Google Calendar e refatoração arquitetural ampla. Nenhum schema ou port de domínio é definido nesta etapa.

## Capabilities

### New Capabilities

- `time-tracker`: entrada privada e página inicial do módulo, independente de conexão Drive e integrada à apresentação do hub.

### Modified Capabilities

- `modular-shell`: descoberta de módulos disponíveis na Home a partir do mesmo registro usado para navegação e rotas.

## Impact

Afeta `src/app/App.tsx`, `HomePage.tsx`, `navigation.ts`, `src/shared/components/Icon.tsx` e um novo `src/modules/time-tracker/TimeTrackerPage.tsx`. Reutiliza os estilos existentes, com ajustes pontuais se necessários. Não acrescenta dependências, serviços, sessões ou armazenamento.

Na implementação, atualizar pacote, lockfile e `.release.json` para selecionar exclusivamente esta change em 1.0.0. Implementar em `dev`; ao concluir os checks locais, abrir PR `dev` → `main` com instruções para teste do usuário. Cada fix relatado nesse ciclo incrementa patch, mantendo pacote, lockfile e alvo coerentes. Merge exclusivo do titular; CI/CD existente valida, cria tag e publica após merge. Registrar evidências e homologação individual antes da próxima feature. Este planejamento não antecipa implementação, tag ou publicação.
