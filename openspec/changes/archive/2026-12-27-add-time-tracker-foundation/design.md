## Context

Motivação e escopo em [proposal.md](proposal.md). `App.tsx` mantém `defaultModules`, filtra Sidebar por `signedIn` (fase e `hub.auth.isValid()`), protege a montagem e preserva destino em memória. `HomePage.tsx` recebe apenas `mangasAvailable` e verifica somente a fase de login. `navigation.ts` já admite acesso público ou pessoal por padrão. Há uma divergência a evitar: a Home precisa receber a mesma seleção autorizada do shell.

O refinamento segue a [visão de produto](../../../../docs/product/time-tracker/README.md), as [regras de negócio](../../../../docs/product/time-tracker/business-rules.md), o [modelo conceitual](../../../../docs/product/time-tracker/domain-model.md) e os [fluxos de usuário](../../../../docs/product/time-tracker/user-flows.md). A visão delimita a fundação em 1.0.0; os fluxos UF-01 a UF-08 e suas regras de domínio serão atendidos nas próximas features. Eles orientam a evolução do módulo, sem exigir modelos, formulários ou comportamentos de execução nesta entrega.

O modelo conceitual, seção Diretrizes, já registra para #15 arquitetura hexagonal com Repository, IndexedDB local-first e documento JSON próprio no Google Drive. Essa direção aprovada é contexto para a evolução; schemas, interfaces dos ports e estratégias de sincronização continuam para o OpenSpec de #15. A fundação não cria essas estruturas nem acopla o Time Tracker ao armazenamento de Mangás.

`Icon.tsx` centraliza Lucide, mas a Sidebar escolhe ícone por condicional entre book/cloud. Os estilos do shell já oferecem cards, cabeçalho, variáveis de tema e navegação mobile. `App.test.tsx` permite injetar módulos e Hub. Playwright tem projetos desktop/mobile e fixture Auth com porta simulada; testes externos verificam artefato público, não login real.

`package.json` está em 0.6.2. `.release.json` seleciona changes arquivadas dessa entrega; `scripts/release.mjs` exige correspondência de todas as changes selecionadas com pacote e duas versões do lockfile. `src/app/App.test.tsx` ainda verifica v0.4.6, valor injetado para testes; revisar a configuração dessa constante para não confundir versão de teste com release.

## Goals / Non-Goals

**Goals:** integrar um módulo privado com mudanças pequenas na apresentação do shell; manter uma origem de nomes/destinos e uma política de acesso para cards e menu; produzir evidências para os oito critérios da issue.

**Non-Goals:** criar camadas vazias de Repository, IndexedDB, providers, domínio ou sincronização. A diretriz de persistência aprovada para #15 não autoriza implementá-la em #14. Esta fundação acrescenta somente a página e sua integração; não cria vínculo com o envelope de Mangás.

## Decisions

### 1. Registro e acesso existentes

Adicionar `id: time-tracker`, `label: Time Tracker`, `path: /time-tracker`, `access: signed-in` e elemento `TimeTrackerPage` ao registro padrão de `App.tsx`. HashRouter produz `/#/time-tracker`. Reutilizar integralmente restauração, expiração, logout e retorno após login. Não criar guard ou sessão próprios. Alternativa de duplicar autenticação aumenta divergência e não oferece comportamento necessário.

### 2. Extensão mínima dos metadados de apresentação

Acrescentar a `HubModule` metadados opcionais tipados de ícone e card inicial (`home`, com descrição e texto de abertura). Derivar o tipo do ícone do componente compartilhado e acrescentar um relógio Lucide ao mapa existente. Preservar fallback de ícone para módulos injetados sem metadados. Mangás e Time Tracker recebem card; Conexão mantém somente entrada de navegação. Não acrescentar plugins, carregamento dinâmico ou outro registro.

No Shell, calcular uma lista de módulos autorizados usando `module.access === public || signedIn`; usá-la na Sidebar e passá-la à Home, que seleciona os módulos com `home`. Home substitui `mangasAvailable` pela lista e deixa de decidir autorização pela fase isolada. Pode manter `useAuth` apenas para saudação. O próprio guard continua protegendo as rotas, inclusive os módulos não visíveis no menu. Preservar a ordem relativa dos destinos existentes e exibir Mangás antes de Time Tracker nos cards.

A alternativa de adicionar `timeTrackerAvailable` e outro card fixo foi descartada porque reproduziria o acoplamento atual e permitiria nomes/destinos divergentes. O card do novo módulo informa que é uma etapa inicial; manter ou remover o placeholder decorativo da Home é ajuste visual local, sem apresentar ações futuras.

### 3. Página pequena e sem efeitos

Criar `src/modules/time-tracker/TimeTrackerPage.tsx` com seção semântica, `h1` Time Tracker, descrição breve e mensagem como “Este é o início do Time Tracker. As funcionalidades serão adicionadas gradualmente.” Reutilizar classes de cabeçalho/painel e tokens atuais; CSS adicional somente se demonstrada necessidade. Sem formulário, calendário, métricas, botões desabilitados ou controles de Drive. Não consumir CloudSession, storage ou `useDriveActions`; importar componentes visuais compartilhados quando útil.

### 4. Testes e rastreabilidade

| Critérios da issue | Evidência planejada |
| --- | --- |
| AC-01 | Vitest de registro padrão e cards/menu; Playwright abre por Home e Sidebar. |
| AC-02 / AC-03 | Sem sessão, restauração pendente, sessão inválida, logout/expiração, endereço direto e retorno após login; conteúdo privado não monta antecipadamente. |
| AC-04 | Auth válida e Drive desconectado/conectado; spies/interceptações atestam zero consentimento ou operações Drive causadas por abrir a página. |
| AC-05 / AC-06 | Playwright desktop/mobile, claro/escuro, teclado, menu, foco, refresh e ausência de overflow; revisão visual. |
| AC-07 | Regressão de Mangás, Conexão, login, tema e módulos injetados, incluindo registro sem Mangás e sem cards elegíveis. |
| AC-08 | Check de release, build, rodapé e version.json coerentes com versão/SHA; tag e produção após merge. |

Para AC-04, iniciar a medição com a identidade estabilizada e sem sincronizações pendentes ou requisições Drive em andamento, tanto no cenário conectado quanto no desconectado. Após essa preparação, registrar a contagem de operações e abrir Time Tracker; a navegação e a montagem da página não devem acrescentar solicitações de consentimento, leitura ou escrita. `HubProvider` já pode retomar sincronizações compartilhadas ao recuperar foco/visibilidade: o teste deve controlar esses eventos e a fila para não atribuir operações anteriores à página. Preservar esse comportamento do shell; a garantia é ausência de operações iniciadas pela abertura do módulo, não suspensão de sincronizações de outros consumidores.

Usar fixtures existentes com AuthPort simulado, sem expor um mecanismo de teste no bundle de produção. Nova suíte de navegador local do Time Tracker usa o registro real de módulos da aplicação e a fixture Auth; ignorar essa suíte quando `PLAYWRIGHT_BASE_URL` aponta à produção, conforme padrão de `auth.spec.ts`. A suíte pública pode verificar bloqueio da nova rota em produção; login Google real e acesso privado publicado exigem homologação do titular. Não prometer funcionamento offline do Firebase: independência de Drive pressupõe identidade validada.

## Risks / Trade-offs

- [Home e guard divergirem] → compartilhar seleção autorizada calculada pelo shell e cobrir sessão com fase signed-in mas validade negativa.
- [Generalização afetar fixtures ou card de Mangás] → metadados opcionais, fallback de ícone e regressão dos registros personalizados, busca/edição/sincronização existentes.
- [Usuário interpretar fundação como calendário pronto] → texto explícito sobre etapa inicial e ausência de botões para capacidades futuras.
- [Mocks não comprovarem autenticação real] → separar evidência automatizada de homologação Google em produção.
- [Publicação 1.0.0 interpretada como todo o MVP] → manter limites da issue #14 e sequência de versões documentados na entrega.

## Migration Plan

Não há migração de dados, novos scopes ou configuração de serviços. Durante implementação em `dev`, alinhar `package.json`, `package-lock.json` (raiz e `packages['']`) e versão da proposal em 1.0.0; selecionar somente `add-time-tracker-foundation` em `.release.json`, removendo referências arquivadas da seleção anterior. A identificação pública já deriva do pacote/build e não precisa de texto fixo.

Executar Node 22, `npm ci`, lint, tipos, testes, check de release, build e Playwright. Abrir PR `dev` → `main` após implementação e verificações; fornecer `npm ci`, `npm run dev -- --host 127.0.0.1` e roteiro dos ACs para teste local. Cada fix do ciclo incrementa patch de pacote, lockfile e change antes dos commits ao mesmo PR.

O titular faz merge. O workflow existente revalida o commit final, cria `v1.0.0` (ou patch homologado) e publica no mesmo fluxo; nunca mover tag ou gravar versão em main. Conferir `https://jcntck.github.io/`, version.json, SHA, execução e tag; registrar em `docs/releases/` evidências e homologação individual. Prosseguir à #15 somente após homologação. Recuperação usa o workflow existente para republicar uma versão anterior identificada, sem alterar tags; não há dados novos a reverter nesta etapa.
