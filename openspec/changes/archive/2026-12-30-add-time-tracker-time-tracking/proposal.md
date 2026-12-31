# Proposal — Time Tracking

## Why

O Time Tracker 1.4.1 já possui cadastros, planejamento, calendário e persistência local-first, mas ainda não oferece operações reais de execução. A [issue #18](https://github.com/jcntck/jcntck.github.io/issues/18) aprova registrar, recuperar e corrigir os intervalos reais sem confundir previsão com fatos.

## Version

`1.5.1` — versão explicitamente aprovada no corpo da issue #18. Implementação autorizada pelo titular após confirmar testes em produção e homologação da 1.4.1. Patch autorizado pelos ajustes de revisão do titular após entrega para teste no PR #32. Aplicação, lockfile e alvo estão alinhados a `1.5.1`; tag e publicação somente após merge exclusivo do titular.

## What Changes

- Acrescentar check-in/out de atividades existentes, Time Blocks e Daily Tasks; instantes atuais por padrão, ajustes retrospectivos, UTC e duração derivada. Bloquear futuro, fim não posterior e sobreposição real, indicando o apontamento conflitante.
- Garantir apenas um apontamento aberto e impedir outro check-in, sem troca automática. Permitir retomadas como registros independentes da mesma atividade/ocorrência.
- Associar ocorrência explicitamente ou por correspondência de atividade e contexto. Critério confirmado pelo titular neste planejamento: Time Block contendo o check-in; Daily Task da data do check-in em seu fuso. Uma candidata vincula automaticamente; várias oferecem seleção ou espontâneo; nenhuma resulta em espontâneo.
- Recuperar execução aberta depois de refresh, meia-noite e alternância sequencial de dispositivos com confirmação remota; não inferir check-out por relógio ou previsão.
- Oferecer consulta e formulários de registro retroativo/correção, inclusive histórico de atividade concluída, e exclusão após dupla confirmação com tombstone durável.
- Mostrar execução preenchida substituindo visualmente a previsão vinculada, com duração parcial e acesso ao ativo. Preservar os dados planejados para análise e manter rolagem nativa estável.
- Reutilizar commits atômicos, IndexedDB por conta, documento próprio no Drive, fila, revisões, recibos e resolução manual da #15. Exercitar conflitos de execução e exclusão sem prometer exclusividade entre dispositivos desconectados.

Fora do escopo: Quick Actions/favoritas/cadastro mínimo/troca atômica (#19), relatórios completos (#20), notificações de apontamentos faltantes, replanejamento assistido, Google Calendar e infraestrutura paga.

## Capabilities

### New Capabilities

- `time-tracker-tracking`: integridade temporal dos apontamentos, associação e retomada, comandos de execução/correção/exclusão, recuperação e formulários privados.

### Modified Capabilities

- `time-tracker-calendar`: substituir a restrição provisória de não oferecer execução e integrar fatos preenchidos/execução parcial, sem remover previsão ou alterar gestos de planejamento.
- `time-tracker`: expor Apontamentos e execução real na navegação privada, preservando cenários históricos, acesso e demais seções.

`time-tracker-storage`, `time-tracker-scheduling` e `time-tracker-activities` são dependências reutilizadas; suas regras de sincronização, referências e conclusão já cobrem os invariantes necessários e não exigem outra capacidade equivalente.

## Impact

Nesta implementação, estender `src/modules/time-tracker/domain/`, os casos de uso de `application/`, a composição em `src/shared/session/hub.ts`, os formulários e o calendário existentes. Reutilizar adapters, tokens visuais e infraestrutura temporal, com testes unitários, de integração e navegador; nenhum novo serviço ou pacote é previsto. Refinar o port civil para entrada factual sem alterar a política de recorrência da #16.

Fontes inspecionadas: [visão, regras, domínio e fluxos](../../../../docs/product/time-tracker/README.md), issues #13/#15/#16/#17/#18/#19/#20 e seus comentários disponíveis, specs vigentes, código e fixtures de teste. Base: `c3b54158985fb1604aaeeb23731ae29673d108a8`, merge documental do PR #31 feito pelo titular, aplicação `1.4.1`.

O titular solicitou aplicação e confirmou explicitamente os testes em produção/homologação funcional da [1.4.1](../../../../docs/releases/1.4.1.md) nesta sessão (“Sim, confirmo pode seguir”). O gate anterior foi atendido; teste e homologação da nova entrega continuam separados. A futura entrega ocorre em `dev`, com pacote/lockfile/alvo alinhados, PR para `main` imediatamente após checks locais, instruções de teste e acompanhamento de CI no head atual. Merge exclusivo do titular; cada correção da aplicação após entrega para teste incrementa patch no mesmo PR. Publicação, tag e homologação são evidências separadas.

Decisões, riscos, dependências e pendências estão em [design.md](design.md); AC-01–AC-13 estão mapeados em [tasks.md](tasks.md). O Status do Project não pode ser lido/alterado pelo conector; o status nativo foi apenas verificado como Backlog. O campo estruturado Target Version diverge (`1.0.0`), mas não substitui a aprovação expressa de `1.5.0`; sua correção permanece pendente.
