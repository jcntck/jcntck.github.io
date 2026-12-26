# ADR-0006 — Mescla por obra e marcadores de exclusão

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

Comparar cópias inteiras por data podia perder obras exclusivas de uma das cópias. Exclusão representada só por ausência não permitia distinguir remoção de uma coleção incompleta. Novels e Comics homônimas precisaram permanecer distintas.

## Decisão

Mesclar `modules.mangas` por grupos de identidade: UUID igual ou tipo efetivo + título normalizado (NFKC, trim, espaços reduzidos e minúsculas). UUID preserva identidade em renomeação/reclassificação; tipo+título reconhece importações com IDs distintos.

O registro completo de maior `updatedAt` vence. Empate entre ativos favorece Drive; exclusão vence ativo empatado. `deletedItems` mantém marcadores com ID, título, data e tipo; uma edição estritamente posterior pode restaurar a obra. Marcadores antigos sem tipo são Comics e não são purgados automaticamente.

Aplicar a mesma função ao conectar, reler e enviar; mescla diferente do remoto vira pendência manual. Reler antes de gravar e confirmar depois; resultado já remoto evita escrita redundante. Outras seções mantêm a política genérica existente.

## Alternativas registradas

A seleção de uma cópia inteira foi superada para mangás. Remover deduplicação por título perderia o reconhecimento de importações. Incluir progresso na identidade criaria outra obra ao concluir uma leitura. A mescla campo a campo foi evitada para não construir combinações nunca salvas.

## Consequências

- Obras exclusivas de cada cópia e exclusões datadas participam da reconciliação.
- Homônimos do mesmo tipo podem ser agrupados; não há similaridade aproximada nem tradução de títulos.
- Data da última leitura não decide a versão técnica. Relógios incorretos continuam relevantes.
- Marcadores retêm informação da obra apagada e não equivalem à exclusão definitiva dos dados.
- A operação não é uma transação distribuída. Clientes antigos com regra só por título podem mesclar homônimos de tipos diferentes incorretamente.

## Evidências

- [Entrega 0.5.6](../releases/0.5.6.md), [contrato de mescla](../storage-contract.md).
- [Design de identidade por tipo](../../openspec/changes/archive/2026-11-29-add-work-types-and-card-details/design.md).
- [mergeMangas](../../src/modules/mangas/sync.ts), [removeReading](../../src/modules/mangas/model.ts), [DriveStorage](../../src/integrations/google-drive/drive.ts), [CloudSession](../../src/integrations/google-drive/session.ts).
