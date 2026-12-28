# Planejamentos do Time Tracker — 1.3.0

Contrato publicado na 1.3.0, com [change arquivada](../openspec/changes/archive/2026-12-28-add-time-tracker-activity-scheduling/proposal.md), da [issue #16](https://github.com/jcntck/jcntck.github.io/issues/16). Fontes de produto: [visão e regras](product/time-tracker/README.md). A publicação e homologação são registradas no relatório da entrega, sem equiparar fixtures a login/Drive reais.

## Uso

Com sessão válida, abrir Time Tracker → Planejamentos. Ativar ou recuperar a base em Sincronização antes do primeiro cadastro. Selecionar uma atividade ativa já cadastrada; modalidade e Fixo/Flexível vêm dela. Tarefa diária tem data sem duração; bloco exige início e fim diferentes. Término anterior ao início indica dia seguinte.

Eventual tem data única. Diária inclui todos os dias; semanal inclui os dias selecionados; quinzenal usa semanas alternadas a partir da segunda-feira da semana inicial. Mensal preserva o dia original, usando o último dia em meses curtos. A data final é opcional e inclusiva.

O fuso é explícito e permanece no formulário ao trocar de dispositivo. Horários repetidos usam o primeiro instante e horários inexistentes avançam pelo salto; a prévia indica ajuste. Um intervalo que fique não positivo exige correção, sem duração inventada. Consultas usam janelas finitas de até 366 dias e não gravam ocorrências.

## Dados e histórico

O mesmo documento e banco guardam registros `schedule`, payload v1. Cada registro pertence a uma atividade e contém snapshots imutáveis em cadeia, com segmentos de regras, exceções e datas nominais reservadas. Uma edição cria snapshot; leitura não cria operação. O crescimento ocorre por alteração explícita, respeitando o limite de upload de 4 MiB UTF-8, sem truncamento de histórico ou fila.

`{scheduleId, ruleId, nominalDate}` identifica uma ocorrência. Remarcar conserva essa referência; mudar regra cria configuração nova. Eventuais e exceções de blocos preservam instantes UTC. Tarefas diárias conservam data/fuso sem intervalo previsto. Não há duplicação do cadastro de atividade, duração persistida ou materialização infinita.

Somente esta ocorrência cria exceção. Esta e futuras usa como corte o início original selecionado, nunca antes da confirmação. Todas as planejadas aplicáveis substitui a faixa futura da série desde a confirmação, inclusive divisões anteriores, conservando o passado. Exceções e ocorrências já referenciadas permanecem individuais; suas datas são reservadas na configuração substituta. Encerrar série não cancela esses compromissos silenciosamente. Cancelamentos continuam consultáveis no histórico.

## Dependências e integridade

Histórico de planejamento impede excluir atividade ou mudar Fixo/Flexível. Eventuais e remarcações individuais não cancelados bloqueiam conclusão enquanto seu intervalo ou dia civil não terminou; a verificação não depende da janela aberta. Uma recorrência apenas virtual não impede concluir. Períodos Completed suprimem inícios de ocorrências, sem truncar blocos anteriores ou reiniciar a âncora na reativação.

Domínio e aplicação recebem `CivilTime`. O adapter usa `@js-temporal/polyfill` explicitamente, sem globais. Os mesmos validators são compostos no controller e nos codecs IndexedDB/Drive. O codec antigo rejeita `schedule` e interrompe envio; atualizar ambos os dispositivos antes de usar. Referências de apontamentos são validadas por contrato; check-in/out pertence à #18.

Dados e intenção de sincronização são atômicos. Formulários com registros alterados exigem revisão; confirmação de metadados apenas não invalida a base. Conflitos preservam cópias para seleção explícita. Séries diferentes podem mesclar; edições concorrentes da mesma série conflitam. Salvamento local e confirmação no Drive são estados distintos. A solução mantém as limitações de alternância sequencial do [contrato de armazenamento](time-tracker-storage-contract.md).

Sobreposição de blocos é aviso, com período verificado explícito. Não bloqueia salvamento, não desloca atividades e não altera a proibição de sobreposição de execuções reais. Calendário interativo, apontamentos, quick actions e relatórios pertencem às próximas entregas.

Voltar ao [índice](README.md).
