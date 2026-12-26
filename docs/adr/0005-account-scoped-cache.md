# ADR-0005 — Cache e pendências por conta

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

O modelo inicial mantinha documentos e tentativas apenas na aba. Isso não atendia à consulta e preservação de edições após refresh. O login persistente e a autorização Drive continuam tendo ciclos independentes.

## Decisão

Persistir snapshot, operações da fila e última sincronização no localStorage sob `my-hub:library:v1:<Google subject codificado>`. Restaurar apenas após identidade válida da mesma conta, usando a fila existente, sem criar um segundo mecanismo no módulo.

Logout/troca limpam memória e dados visíveis, mas preservam caches por conta no navegador. Desconectar somente Drive preserva consulta e edição local. Tokens Drive e formulário não salvo continuam voláteis. Falha de leitura/escrita do cache gera aviso; sem persistência disponível as alterações permanecem somente na aba.

## Alternativas e evolução registradas

O estado somente em memória era a solução inicial e foi substituído para biblioteca/operações. A revisão não moveu documentos para Firebase nem acrescentou serviço de armazenamento. Os registros não apresentam uma comparação formal entre localStorage e outros bancos locais; não se atribui uma justificativa não documentada a essa escolha.

## Consequências

- Biblioteca e intenções salvas podem sobreviver a refresh sem leitura Drive.
- Não há armazenamento compartilhado entre origens, perfis ou dispositivos.
- Cache não é backup nem autenticação. A restauração do login ainda pode exigir rede.
- Isolamento por chave é funcional, sem criptografia do JSON ou proteção contra script na origem.
- Logout não é exclusão definitiva. Não há expiração/purga de cache definida.

## Evidências

- [Design de cache, revisão 0.4.6](../../openspec/changes/archive/2026-11-09-add-manga-reading-tracker/design.md).
- [BrowserLibraryCache](../../src/shared/storage/cache.ts), [restauração e persistência](../../src/integrations/google-drive/session.ts), [composição após login](../../src/shared/session/hub.ts), [contrato](../storage-contract.md).
