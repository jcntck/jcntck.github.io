# ADR-0010 — Persistência independente e local-first do Time Tracker

- Status: implementada e publicada em 1.1.0; aceite geral de fechamento recebido. Evidências detalhadas de homologação real permanecem identificadas no relatório da entrega.
- Data: 2026-12-27.
- Referências: [issue #15](https://github.com/jcntck/jcntck.github.io/issues/15), [design](../../openspec/changes/archive/2026-12-27-add-time-tracker-persistence-sync/design.md), [contrato](../time-tracker-storage-contract.md).

## Contexto

A fundação 1.0.0 disponibiliza a entrada privada. As próximas features precisam de dados duráveis e alternância sequencial entre dispositivos, com infraestrutura gratuita. CloudSession reunia autorização Drive e regras do documento legado, cuja política manual/mescla não serve ao Time Tracker.

## Decisão

Adotar arquitetura hexagonal no novo módulo, com Repository transacional, domínio/aplicação independentes dos adapters e coordenador de sincronização separado. Usar IndexedDB por conta com outbox/lotes/conflitos duráveis. O store records preserva um mapa por conta, atualizado integralmente com os stores de metadados/fila na mesma transação. Revisão local esperada protege contra sobrescrita entre operações locais; Web Locks coordena envios entre abas e BroadcastChannel sinaliza mudanças sem dados privados.

Persistir documento próprio `my-hub-time-tracker.json`, descoberto por propriedade privada `time-tracker-v1`, com envelope, IDs/revisões de registros, recibos e tombstones. Inicializar vazio somente por ação explícita após ausência confirmada; reservar fileId antes do POST para repetir a criação sem duplicar arquivos. Não alterar documento, cache localStorage ou fila manual de Mangás.

Extrair DriveAuthorization compartilhada, mantendo fachada e factories de CloudSession. O token fica em memória e é vinculado a identidade/geração; erro no documento legado não invalida a autorização conferida para o documento Time Tracker. Não criar login, consentimento ou token persistido por módulo.

Reconciliar em três vias por identidade e base conhecida, sem Last Write Wins do documento. Validar o estado integral antes de publicar. Preservar cópias conflitantes e exigir decisão manual. Confirmação remota ocorre por releitura e reconhecimento de operações; uma confirmação não descarta edições posteriores.

## Alternativas e consequências

Reutilizar `stageSection` ou a mescla de Mangás acoplaria o módulo à política incorreta. Backend, SQLite, banco relacional e adapters especulativos acrescentariam escopo sem necessidade. Os tipos de planejamento/favoritos serão introduzidos por codecs nas suas features, preservando história e evitando materialização de recorrências.

Não há garantia de compare-and-swap no upload nem locking entre dispositivos. Uso suportado é sequencial e as limitações ficam explícitas. Sem Web Locks, envio é bloqueado; leitura/commit local continuam disponíveis. Evicção do navegador pode remover dados locais; confirmação no Drive é necessária para alternar dispositivos. Recibos, tombstones e recovery crescem sem purga automática; uploads têm limite conservador de 4 MiB, sem truncar dados para caber.

Os testes usam mocks de transporte, IndexedDB simulado e real em navegador. A homologação real usa um documento vazio, sem dados de demonstração na produção. A prova funcional de check-in/out pertence à #18. Firebase permanece restrito à autenticação no plano aprovado; nenhuma cobrança é ativada.
