# Quick Actions do Time Tracker

## Why

O registro cotidiano ainda exige formulários de apontamento mesmo para iniciar ou finalizar no horário atual. A [issue #19](https://github.com/jcntck/jcntck.github.io/issues/19) aprova atalhos contextuais e favoritos que reutilizam o domínio existente, com confirmação de troca e integridade local.

## Version

`1.6.1` — patch de revisão autorizado pela regra permanente do projeto sobre o alvo inicial 1.6.0. O titular solicitou Quick Actions abaixo do calendário. O alvo MVP foi aprovado no corpo da issue #19 e na [visão do produto](../../../../docs/product/time-tracker/README.md). Planejamento entregue com aplicação 1.5.1; na aplicação autorizada em 31/12/2026, pacote/lockfile e seleção exclusiva da release foram alinhados inicialmente a 1.6.0 e agora ao patch 1.6.1. [Entrega inicial](../../../../docs/releases/1.6.0.md) e [revisão 1.6.1](../../../../docs/releases/1.6.1.md).

## What Changes

- Painel original, responsivo e acessível em todas as seções privadas do Time Tracker: execução atual, previsões atuais, próxima previsão e Daily Tasks do dia ainda não executadas. Sem ação global no shell.
- Favoritas manuais ordenáveis, sem limite fixo, por identidade de atividade e com persistência/sincronização por conta. Nome e categoria são consultados do cadastro atual; concluídas não oferecem execução.
- Início sem execução ativa e finalização explícita diretos, com horário atual. Seleção da própria atividade ativa não grava.
- Troca com duas confirmações explícitas e instante comum capturado na confirmação final; checkout e check-in são uma operação local integral com fila durável. Cancelamento, base obsoleta ou falha local preservam a execução anterior.
- Seleção de ocorrência inequívoca/ambígua conforme #18 e cadastro espontâneo mínimo conforme #13, com Daily Task inicial e escolha de Time Block/Fixed/Flexible antes de confirmar. Para atividade nova, cadastro e início são preparados e salvos juntos.
- Deltas preservam contratos vigentes de execução padrão, exclusividade, histórico, privacidade, calendário e Storage.

Ficam fora: recomendações por frequência, central de pendências, alertas de registros faltantes, relatórios #20, integração Calendar, replanejamento assistido, automação com aplicação fechada e transação distribuída no Drive.

## Capabilities

### New Capabilities

- `time-tracker-quick-actions`: seleção contextual, favoritas, comandos diretos/troca confirmada e cadastro espontâneo mínimo, com tratamento acessível de falhas.

### Modified Capabilities

- `time-tracker-calendar`: apresentar o resumo e os comandos de execução no painel abaixo do calendário, preservando acesso fora do período e atualizações sem escrita.
- `time-tracker`: disponibilizar Quick Actions no módulo preservando cenários históricos e proteção privada. O contrato padrão de `time-tracker-tracking` continua bloqueando outro check-in; a troca explícita pertence à nova capacidade.

Storage e cadastro já exigem commit composto, formato compatível e identidade estável; não precisam de requisitos duplicados. Os detalhes de preferências e sua compatibilidade ficam na nova capacidade e no design.

## Impact

Áreas futuras: `src/modules/time-tracker/` (domínio, aplicação, painel, formulários, composição de validadores), `src/shared/session/hub.ts` (injeção dos serviços), testes de domínio/contrato/browser e documentação de entrega. Reutilizar React, CivilTime, Repository, IndexedDB, codec e sincronizador; nenhuma dependência, serviço pago ou permissão Google adicional prevista. Clientes antigos deverão bloquear gravação ao encontrar o novo tipo de preferências, preservando dados.

Fontes: [regras BR-038–044, 056, 060, 063, 065/067 e 084–088](../../../../docs/product/time-tracker/business-rules.md), [modelo](../../../../docs/product/time-tracker/domain-model.md), [UF-04/05](../../../../docs/product/time-tracker/user-flows.md), issues #13/#15/#16/#17/#18 e specs vigentes. [Design](design.md) registra inspeção, decisões e riscos; [tasks](tasks.md) mapeia os doze critérios de aceitação.

## Dependencies and Delivery

Dependências técnicas #13/#15/#16/#17 entregues; #18 publicada em 1.5.1 e homologada pelo titular em 31/12/2026 após a entrega do planejamento. O [relatório da etapa anterior](../../../../docs/releases/1.5.1.md) e a issue #18 registram seu aceite geral, sem inventar resultados individuais. O novo pedido de aplicação e a confirmação “Sim teste, pode finalizar a outra e iniciar essa” satisfazem o gate da implementação atual.

Planejamento exclusivo em `dev`, PR documental para `main` com `Refs #19`, sem fechamento da issue, incremento, tag ou publicação. Na implementação futura: alinhar alvo/pacote/lockfile e seleção de release a 1.6.0; abrir PR de aplicação imediatamente após checks locais, com vínculo formal e `Closes #19` (fecha no merge pelo titular), roteiro de teste e acompanhamento do CI no SHA atual. Cada correção de aplicação relatada após a entrega incrementa patch no mesmo PR. Merge exclusivo do titular; Prod cria a tag final e publica; registrar testes reais e homologação sem presumir resultados.

## Review and Pending Decisions

- Homologação funcional da #18 e autorização de implementação pelo titular foram confirmadas em 31/12/2026; testes/homologação da 1.6.x seguem seu ciclo próprio e não são presumidos.
- As decisões técnicas e de seleção contextual estão completas no design e sujeitas à revisão do titular; não há versão ou escolha técnica material deixada para inventar durante a aplicação.
- Atualização do campo real Status depende de ferramenta com escrita adequada. Corpo/comentário não substitui essa operação; não tratar o planejamento como Done da feature.
- Reasoning recomendado para aplicar: **high**, pela composição transacional, validação de concorrência, associação temporal e evolução compatível de preferências; detalhes visuais seguem o design proposto e exigem teste desktop/mobile.
