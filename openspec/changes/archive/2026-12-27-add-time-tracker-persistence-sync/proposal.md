## Why

A issue [#15 — Data Persistence & Synchronization](https://github.com/jcntck/jcntck.github.io/issues/15) estabelece a base para preservar os dados privados do Time Tracker e alternar sequencialmente entre computador e celular. A fundação 1.0.0 já foi publicada e homologada; as próximas features precisam de persistência local durável, confirmação remota e reconciliação que não descarte alterações silenciosamente.

Fontes de produto: [visão](../../../../docs/product/time-tracker/README.md), [regras de negócio](../../../../docs/product/time-tracker/business-rules.md), [modelo conceitual](../../../../docs/product/time-tracker/domain-model.md) e [fluxos](../../../../docs/product/time-tracker/user-flows.md). O [contrato atual](../../../../docs/storage-contract.md), os ADRs 0002–0006 e a implementação existente orientam a compatibilidade com Mangás, sem estender sua política de mescla ao novo módulo.

## Version

`1.1.0`

Versão explicitamente aprovada pelo titular na issue #15. O planejamento partiu de `1.0.0`; a implementação alinha pacote e lockfile em `1.1.0`.

## What Changes

- Organizar domínio, aplicação e adapters do Time Tracker em arquitetura hexagonal, com Repository transacional e sincronização separada da persistência.
- Persistir estado local, base remota, fila, tentativas e conflitos em IndexedDB por identidade Google; confirmar salvamento local somente após commit da transação.
- Criar documento privado `my-hub-time-tracker.json`, identificado por propriedade própria no Drive, sem usar o envelope `my-hub.json` nem o cache de Mangás.
- Reutilizar uma autorização Drive compartilhada, com credencial volátil e conta conferida, separando seu ciclo de vida do documento legado. Preservar login, escopos e ações manuais existentes de Mangás/Conexão.
- Sincronizar automaticamente alterações locais duráveis com debounce e em eventos relevantes, mediante autorização já concedida, sem polling ou consentimento automático. Retomar pendências após reconexão/refresh da mesma conta.
- Reconciliar por identidade e revisão de registro a partir da base conhecida; usar operações idempotentes, tombstones e validação integral. Mesclar mudanças compatíveis e preservar divergências para decisão manual, sem Last Write Wins do documento.
- Expor estados de armazenamento/sincronização e recuperação no módulo. Permitir inicialização explícita de um documento vazio real para homologar a infraestrutura entre dispositivos, sem cadastros ou apontamentos fictícios.
- Testar contratos, IndexedDB real em navegador, transporte Drive simulado, conflitos e regressão; documentar limites, consumo observado e homologação real.

Fora do escopo: telas/casos de uso de cadastro (#13), planejamento (#16), calendário (#17), check-in/out (#18), Quick Actions (#19), análises (#20), Calendar, migração de Mangás, colaboração simultânea, locking distribuído, login offline garantido, SQLite, backend e serviços pagos. O contrato pode transportar fatos de execução aberta em fixtures; a prova funcional de check-in/out entre dispositivos pertence à #18.

## Capabilities

### New Capabilities

- `time-tracker-storage`: contratos de persistência, durabilidade local por conta, documento remoto próprio, reconciliação, recuperação e confirmação observável do Time Tracker.

### Modified Capabilities

- `time-tracker`: manter acesso sem Drive e evoluir a página inicial para apresentar a infraestrutura disponível. Com autorização já válida, ativação/retorno ao módulo passa a poder consultar/sincronizar seu documento; substituir explicitamente a restrição absoluta de nenhuma operação Drive da fundação.

## Impact

Novas camadas em `src/modules/time-tracker/{domain,application,adapters}` e composição em `src/shared/session/hub.ts`. Extração restrita da autorização de `src/integrations/google-drive/session.ts`, preservando a fachada `CloudSession`, `DriveStorage`, `BrowserLibraryCache` e a fila manual de Mangás. Ajustes em `HubProvider`, hooks, `useDriveActions`, página Time Tracker e testes de integração/navegador. IndexedDB nativo; avaliar apenas `fake-indexeddb` como dependência de desenvolvimento para testes de transação, complementados por navegador real. Nenhum novo scope, banco remoto ou recurso pago.

Durante a implementação, registrar a nova decisão arquitetural em `docs/adr/`, contrato próprio em `docs/`, links no índice e evidências em `docs/releases/`; manter a documentação histórica identificada por versão. Não solicitar tag documental neste planejamento. Em `dev`, alinhar pacote/lockfile e `.release.json` exclusivamente a esta change; executar os checks e abrir imediatamente PR `dev` → `main` para teste local. Cada fix relatado nesse ciclo incrementa patch de pacote, lockfile e alvo da change no mesmo PR. O titular faz merge; o workflow existente valida o commit final, cria `v<versão-final>` e publica sem alterar `main`. Registrar versão, URL, SHA, execução e homologação antes da próxima feature. A implementação e a entrega seguem o roteiro de tasks, com homologação pelo titular.
