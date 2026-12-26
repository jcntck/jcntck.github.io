# ADR-0004 — Sessão compartilhada e sincronização explícita

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

Conexão e biblioteca precisam compartilhar identidade, documento e fila. Salvar um formulário local não comprova gravação remota. O comportamento de sincronização evoluiu para concluir, em um clique, as intenções existentes sem absorver indefinidamente novas edições.

## Decisão

Compor uma instância de `AuthSession` e `CloudSession` em `Hub`, distribuída por contexto React e assinaturas `getSnapshot`/`subscribe`. Consumidores preparam alterações por `stageSection`; `useDriveActions` centraliza autorização e a entrada de sincronização.

Conectar/Reler não enviam. Mangás usa operações `manual: true`, mesmo que a automação da sessão esteja habilitada para outro consumidor. `sync()` captura intenções de um ciclo finito, envia em sequência e confirma por releitura. Edições posteriores ficam pendentes. A automação de operações não manuais usa debounce de 750 ms com token válido e aba ativa; falha/conflito/expiração pausam o envio.

## Alternativas registradas

Uma biblioteca adicional de estado global foi dispensada. Chamar sincronização duas vezes incondicionalmente não resolvia filas maiores. Drenar a fila até ficar vazia poderia incorporar continuamente edições posteriores ao clique.

## Consequências

- UI distingue “salvo no navegador”, pendência, envio e confirmação remota.
- Operações compartilham serialização, identidade de tentativa e ciclo de vida da conta.
- Controladores/adaptadores injetáveis permitem testes sem consentimento real.
- `CloudSession` é um ponto central de complexidade e conhece `mergeMangas`; não há independência completa entre integração e domínio.
- Serialização local não elimina corridas com outra aba/dispositivo.

## Evidências

- [Design de estado compartilhado](../../openspec/changes/archive/2026-11-07-add-google-sign-in/design.md).
- [Design do ciclo de sincronização](../../openspec/changes/archive/2026-11-29-fix-drive-sync-experience/design.md).
- [Hub](../../src/shared/session/hub.ts), [provider](../../src/shared/session/HubProvider.tsx), [ações](../../src/shared/session/useDriveActions.ts), [CloudSession](../../src/integrations/google-drive/session.ts).
