# Contrato de apontamentos — Time Tracker 1.5.1

Implementação da [issue #18](https://github.com/jcntck/jcntck.github.io/issues/18), [change e decisões](../openspec/changes/archive/2026-12-30-add-time-tracker-time-tracking/design.md). Estende [armazenamento](time-tracker-storage-contract.md), [planejamento](time-tracker-scheduling-contract.md) e [calendário](time-tracker-calendar-contract.md). Publicação e homologação da 1.5.1 dependem das etapas do [relatório de revisão](releases/1.5.1.md); a [entrega inicial](releases/1.5.0.md) conserva suas evidências históricas.

## Identidade e intervalo factual

`time-entry` continua em payloadVersion 1, no envelope/banco físico existentes. Payload: activityId, startedAt UTC, endedAt UTC ou null e occurrenceRef opcional `{scheduleId, ruleId, nominalDate}`. Não são persistidos duração, fragmentos, contagens, estado visual ou término inferido. Atualizações conservam ID e campos compatíveis desconhecidos; cada mutação tem nova revisão.

Activity Active significa elegibilidade cadastral; execução atual é identificada por endedAt null. Só existe um apontamento aberto. Retomar cria novo ID, preservando atividade e referência explícita; não reabre o registro anterior. Troca em uma operação fica na #19.

A validação considera todos os fatos não excluídos da conta, inclusive fora da tela: UTC válido, fim estritamente posterior e ausência de interseção positiva entre intervalos `[início,fim)`. Aberto usa fim infinito para exclusividade. Adjacência é válida; sobreposição planejada não impede fato válido. Erros identificam atividades/intervalos conflitantes para correção manual, sem deslocamento/corte automático.

Criação/correção/check-out não podem informar futuro contra o clock do comando. Leitura remota não apaga ou rejeita histórico confirmado só por clock receptor atrasado; a interface alerta e comandos inválidos continuam bloqueados. Clock não decide merge.

## Entrada, fuso e precisão

Agora é padrão de check-in/out e captura o instante na confirmação final, preservando segundos/milisegundos. Entrada manual aceita minuto, zerando segundos/milisegundos somente na borda editada. Reabrir, trocar fuso ou confirmar sem edição conserva UTC original e não grava no-op.

Início/fim possuem datas independentes. Overnight é explícito, sem fim à meia-noite. Fuso usa select legível e valores IANA exatos. Horário factual inexistente é rejeitado; repetição exige escolher offset. New York 14/03/2027 02:30 não existe; 07/11/2027 01:30 pode ser 05:30Z (-04:00) ou 06:30Z (-05:00). A política compatible da previsão da #16 permanece intacta.

## Associação

Critério confirmado pelo titular: mesma atividade e Time Block contendo o check-in (início inclusivo/fim exclusivo), ou Daily Task da data do check-in no fuso do planejamento. Projetor existente considera overnight/remarcações; canceladas e inválidas ficam fora e referências são deduplicadas.

- Zero candidatas: espontâneo.
- Uma candidata: vínculo automático apresentado na revisão.
- Várias: escolha explícita ou espontâneo antes de salvar.
- Referência explícita válida da mesma atividade: execução pode ocorrer fora do horário previsto.

Agora revalida associação na confirmação; mudança de candidata exige revisão. Corrigir horários não reatribui vínculo. Remarcar/cancelar previsão depois de executar conserva seus fatos/referências históricas. Várias entradas podem compartilhar a ocorrência.

## Comandos e transações

TrackingService prepara prévia sem escrita e executa start, stop, createClosed, correct e delete sobre baseline documentId/registros. Mudança apenas em metadados de confirmação não invalida registro equivalente; mudança real exige revisão com base atual, preservando rascunho na mesma conta.

Registro e intenção de sincronização são confirmados no mesmo commit do controlador; somente evento complete local permite anunciar salvamento. Falha preserva registros/fila anteriores. No-op/cancelamento não chamam commit; submit fica bloqueado durante operação. Serviços recebem ports, clock e IDs, sem APIs físicas no domínio/aplicação.

Nova entrada, inclusive retroativo/retomada, exige atividade Active. Histórico fechado Completed aceita correção/exclusão sem reativação; novo apontamento e reabertura permanecem proibidos. Execução aberta e compromisso individual futuro continuam bloqueando conclusão da atividade.

## Exclusão e reconciliação

Excluir exige primeira confirmação contextual e depois revisão/segunda confirmação. Nenhuma etapa anterior à última escreve. Cancelar ou falhar localmente preserva a entrada; mudança da base exige nova revisão. Excluir aberto libera execução somente após sucesso local, sem fabricar check-out.

Tombstone conserva deleted true, nova revision, previousRevision e payload original; sai da consulta, mas mantém recuperação local/remota. Não significa apagamento físico completo. Não há expurgo ou restauração automática.

Exclusão contra cópia base inalterada conserva tombstone; edição concorrente ou base não confiável exige seleção manual. Dois abertos, sobreposição e conclusão concorrente com start bloqueiam a união inválida. Sincronização preserva base/local/remoto e apresenta atividade/limites/aberto/excluído. Escolha inválida é rejeitada; descarte exige novamente confirmação. Adiar/cancelar mantém conflito após refresh. Sem LWW, ajuste em cascata ou lock distribuído.

## Consulta, recuperação e cálculo

Apontamentos: `/#/time-tracker/entries`, filtros por interseção/atividade, semana atual por padrão, início decrescente/desempate ID e 20 por página. Filtro retorna à primeira página; resumo aberto independe do período/paginação. Teclado/toque, foco/Escape, erros associados, temas e zoom são atendidos. Logout remove conteúdo/rascunhos visíveis sem apagar fila durável da identidade anterior.

Base local inicializada permite operar sem Drive com login válido. Refresh recupera fatos/fila, mas token Drive não é persistido: reconectar quando necessário. Uso sequencial: A inicia e aguarda confirmação; B conecta mesma conta e relê antes de operar; B encerra/confirma; A relê. Resposta perdida usa receipts/releitura e conserva edição posterior ao envio. Não há exclusividade global offline ou envio com aplicação fechada.

Calendário substitui a previsão vinculada por seus fatos preenchidos. Compara a referência completa, considerando também fatos fora da janela/abertos sem duração; não oculta outras datas ou atividades espontâneas por heurística de nome/horário. Não há faixas fixas Previsto/Real. Múltiplas retomadas mantêm a substituição; a exclusão do último fato restaura a previsão tracejada. Daily Task vinculada sai da faixa de tarefas previstas. Planejamentos permanecem intactos no armazenamento e na consulta de séries/análise. A próxima previsão desconsidera ocorrências já executadas. Intervalos independentes sobrepostos continuam acessíveis por colunas compartilhadas. Aberto desenha só o trecho até agora, com parcial rotulada e resumo acessível fora do período. Não encerra ao fim da previsão, meia-noite ou fechamento do navegador. Fragmentos por dia/DST mantêm ID; fatos usam formulário e não arraste/resize. Consulta/relógio não criam operações; fila anterior pode ser retomada conforme Storage.

Duração em período: `max(0,min(E.end,P.end)-max(E.start,P.start))`. Limites civis convertem-se individualmente a UTC: dias podem ter 23/25h. Contagem usa check-in; dias distintos exigem interseção positiva. 23:00–01:00 corresponde a um fato, 2h, 1h/dia, contagem no primeiro dia e dois dias distintos; fim exato à meia-noite não soma próximo dia. Aberto só fornece parcial visual, sem agregado histórico consolidado ou relatório nesta versão.

## Evidências e limites

Domínio, serviço, codec, IndexedDB real, remoto controlado e Playwright mapeiam AC-01–13 nas tarefas da change. Fixtures são sintéticas; não geram demonstrações em produção. A medida local cobre 10.000 entradas/200 itens visuais e aberto antigo limitado à janela; tempo/ambiente ficam no relatório. Testes físicos Google/Drive, leitor de tela, cotas efetivas e homologação da 1.5.1 permanecem pendentes até relato/evidência próprios.

Voltar ao [índice](README.md).
