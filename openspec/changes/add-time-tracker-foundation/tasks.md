## 1. Preparação e versão

- [x] 1.1 Confirmar branch `dev`, preservar alterações locais alheias e conferir versão alvo aprovada `1.0.0` na issue #14 e proposal antes de implementar.
- [x] 1.2 Alinhar `package.json` e versões raiz/`packages['']` de `package-lock.json` com a change; selecionar exclusivamente `add-time-tracker-foundation` em `.release.json`, sem referências arquivadas da entrega anterior.

## 2. Integração modular e Home

- [x] 2.1 Estender `HubModule` com metadados opcionais de ícone e card (`home` com descrição e ação), reutilizando o tipo de ícone compartilhado; adicionar relógio Lucide e preservar fallback para registros sem metadados.
- [x] 2.2 Registrar `time-tracker`, nome Time Tracker, rota `/time-tracker`, acesso `signed-in` e página no registro padrão; manter destinos existentes e aplicar os guards atuais sem nova sessão.
- [x] 2.3 Derivar módulos autorizados no Shell com validade de identidade e acesso; usar a seleção na Sidebar e passá-la à Home. Renderizar cards a partir dos metadados do registro, removendo `mangasAvailable`, mantendo card de Mangás e Conexão somente na navegação.

## 3. Página inicial

- [x] 3.1 Criar `TimeTrackerPage.tsx` com título, descrição e mensagem da etapa inicial, sem dados fictícios ou controles de funcionalidades futuras, sem efeitos de Drive ou persistência.
- [x] 3.2 Aplicar estilos e temas existentes e conferir hierarquia semântica, foco e responsividade; realizar somente ajustes CSS locais necessários.

## 4. Testes e verificações locais

- [x] 4.1 Ampliar Vitest de App/Home para cards e navegação autorizados, registro sem Mangás/sem cards, metadados opcionais e ausência de links para módulos não registrados; preservar testes de módulos públicos injetados.
- [x] 4.2 Cobrir rota Time Tracker sem login, restauração pendente, sessão válida/inválida, retorno após login e logout/expiração; verificar que conteúdo privado não monta antes da validação. Cobrir página com e sem Drive e ausência de consentimento/leitura/escrita disparados por sua abertura: estabilizar a identidade, garantir ausência de sincronizações pendentes ou requisições em andamento e medir novas operações após abrir a página. Controlar foco/visibilidade e fila na fixture, preservando a retomada de sincronização compartilhada do shell.
- [x] 4.3 Acrescentar Playwright local usando fixture Auth existente e registro real: entrada via Home/Sidebar, endereço direto e refresh, login/logout, Drive independente, temas claro/escuro, teclado/menu, desktop/mobile e ausência de overflow. Ampliar verificação pública de bloqueio da rota sem login; não executar fixture privada contra produção.
- [x] 4.4 Executar `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:release`, `npm run build` e `npm run test:browser` em Node 22. Validar regressão de Mangás, Conexão e autenticação; conferir versão/SHA no build e registrar resultados, distinguindo mocks de validação real.
- [x] 4.5 Validar a change com `openspec validate add-time-tracker-foundation --strict` e conferir que o diff não inclui funcionalidades ou mudanças de dados das próximas issues.

## 5. Entrega e homologação

- [x] 5.1 Após implementação e checks locais, abrir imediatamente PR `dev` → `main` referenciando #14; fornecer instruções `npm ci` e `npm run dev -- --host 127.0.0.1` e roteiro AC-01 a AC-08 para revisão local.
- [ ] 5.2 Acompanhar avaliação e corrigir problemas no mesmo PR; cada fix solicitado incrementa patch de pacote, lockfile e alvo da change, mantém evidências coerentes e repete verificações afetadas.
- [ ] 5.3 Aguardar merge exclusivo do titular e acompanhar o workflow de produção: validação do commit final, tag `v<versão-final>` e publicação; não antecipar tag, mover tags ou realizar merge.
- [ ] 5.4 Conferir versão alvo/pacote/lockfile, rodapé/version.json, SHA, tag, execução e URL publicada; registrar evidências em `docs/releases/` sem dados privados e obter homologação explícita, incluindo login real, acesso ao Time Tracker sem Drive e regressão em produção. Iniciar #15 somente após essa homologação.
