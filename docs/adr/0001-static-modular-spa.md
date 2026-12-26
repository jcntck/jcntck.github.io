# ADR-0001 — SPA modular estática

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

O projeto pessoal precisa reunir módulos em um endereço público, sem servidor, banco ou domínio contratado. A primeira entrega precisava validar navegação, build e publicação antes das integrações Google e do módulo de leituras.

## Decisão

Usar React, TypeScript, Vite, npm e lockfile em um repositório único, publicado no GitHub Pages na raiz `/`. Adotar React Router com HashRouter. O shell registra módulos com `HubModule`, compartilhando navegação, política de acesso, tema e identificação pública da versão.

Na implementação atual, `main.tsx` monta React/HashRouter e `App.tsx` contém o registro padrão de Mangás e Conexão. A estrutura é ampliada conforme funcionalidades existentes; módulos não são aplicações independentes.

## Alternativas registradas

Aplicações em repositórios separados, monorepo de pacotes e microfrontends foram considerados desnecessários para esta escala. Rotas hash foram escolhidas para não depender de reescrita de caminhos no host estático.

## Consequências

- Um único pacote atende computador e celular e pode ser servido como arquivos estáticos.
- Refresh e acesso direto às rotas funcionam no Pages por fragmento.
- Todos os módulos compartilham processo, origem e confiança JavaScript; não há isolamento de segurança por pasta.
- Integrações precisam operar no navegador sem segredos de servidor. O pacote permanece público mesmo com rotas pessoais.

## Evidências

- [Design original do shell](../../openspec/changes/archive/2026-11-06-add-modular-shell/design.md).
- [Entrada](../../src/main.tsx), [composição e rotas](../../src/app/App.tsx), [contrato de módulo](../../src/app/navigation.ts), [build](../../vite.config.ts).
