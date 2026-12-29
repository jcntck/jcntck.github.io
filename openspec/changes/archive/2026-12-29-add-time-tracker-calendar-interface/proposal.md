# Proposal — Calendar Interface

## Why

O Time Tracker 1.3.0 já permite planejar atividades por formulários, mas ainda falta a visão temporal principal para consultar e reorganizar a rotina. A [issue #17](https://github.com/jcntck/jcntck.github.io/issues/17) aprova o calendário semanal no desktop e diário no celular, reutilizando as operações de Scheduling.

## Version

`1.4.1` — patch autorizado pelas correções de layout solicitadas pelo titular após a entrega para teste da `1.4.0` no PR #30, conforme AGENTS.md. A versão inicial `1.4.0` foi aprovada na issue #17. Pacote e lockfile acompanham o alvo atual; tag e publicação somente após merge do titular.


## What Changes

- Acrescentar Calendário como página inicial privada do módulo e submenu próprio, preservando Atividades, Categorias, Planejamentos e Sincronização.
- Desktop: semana segunda–domingo, grade de 24h e posição inicial próxima da hora atual. Celular: dia com seletor semanal e formulários operáveis por toque.
- Exibir tarefas diárias acima da grade, previsão tracejada, data/hora atuais, linha de agora, próxima atividade e navegação com retorno a Hoje.
- Projetar somente a janela consultada pelo motor da #16, com tratamento de exceções, fusos, meia-noite e sobreposições; consulta e renderização não gravam dados de negócio.
- Selecionar intervalo, mover e redimensionar no desktop em passos de 15 minutos; abrir formulário com a proposta e exigir confirmação. Clique consulta detalhes; double click edita. Formulário aceita minutos e cobre teclado/toque.
- Compartilhar edição/prévia/confirmação com Planejamentos, mantendo escopos de série, cancelamento confirmado, histórico e proteção contra estado desatualizado.
- Manter estados reais de base vazia/indisponível, pendência, falha e conflito. Nenhum apontamento simulado ou controle de execução antes da #18.

## Correções aprovadas na revisão 1.4.1

O titular solicitou ocupar toda a largura útil do módulo; destacar horário, próxima previsão e Drive acima dos controles; substituir identificadores técnicos por nomes como “Horário de Brasília”; localizar datas/horas; retirar a lista visível de ações; aplicar cores e responsividade pontuais; escolher fuso por select. Aplicar largura, ações e apresentação temporal também às superfícies anteriores pertinentes, preservando o escopo de um futuro módulo de UX/Design. Estes ajustes substituem a proposta de lista cronológica visível: nomes dos blocos, detalhes, editor e Planejamentos mantêm operação por teclado/toque. Não alteram regras de negócio ou armazenamento.

## Capabilities

### New Capabilities

- `time-tracker-calendar`: consulta visual temporal responsiva, navegação, estados e interação acessível com o planejamento existente.

### Modified Capabilities

- `time-tracker`: apresentar o calendário disponível, adicioná-lo à navegação privada e torná-lo entrada padrão, preservando capacidades e cenários anteriores.

## Impact

Afeta futuramente `TimeTrackerPage.tsx`, o retorno ao módulo em `src/app/App.tsx`, testes de rotas, `ScheduleManager.tsx`, novos componentes e projeções de apresentação dentro de `src/modules/time-tracker/`, e estilos do shell. Reutiliza `projectSchedule`, `overlapKeys`, `SchedulingService.prepare/execute`, `CivilTime`, Repository/IndexedDB e Drive (#13/#15/#16). Sem alteração esperada do schema persistido ou nova biblioteca de calendário; justificativa e limites no [design](design.md).

Fontes: [visão](../../../../docs/product/time-tracker/README.md), [regras](../../../../docs/product/time-tracker/business-rules.md) (BR-010–020, BR-025, BR-059–062, BR-068–078), [domínio](../../../../docs/product/time-tracker/domain-model.md), [fluxos](../../../../docs/product/time-tracker/user-flows.md) (UF-02/03), specs vigentes e [contrato da #16](../../../../docs/time-tracker-scheduling-contract.md). O [relatório 1.3.0](../../../../docs/releases/1.3.0.md) registra publicação e homologação posterior: o titular respondeu “Sim, tudo certo” nesta sessão, em 2026-12-28, à pergunta explícita sobre testes em produção e liberação da 1.4.0. O pedido para aplicar e essa homologação satisfazem as pré-condições da implementação.

Fora do escopo: #18–20, Google Calendar, relatórios, apontamentos faltantes, realocação automática/cascata, modo mensal/anual, drag/resize obrigatório no celular e cópia visual de terceiros. Não cria serviços pagos.

## Delivery and decisions

Trabalho em `dev`, revisão por PR para `main`, merge exclusivo do titular. Planejamento referencia #17 sem fechá-la. Reutilizar o PR documental #29, cujo diff contém governança e fechamento administrativo da 1.3.0, sem código de outra versão; atualizar título/descrição para todo o diff. A futura entrega da aplicação terá PR compatível próprio, `Closes #17` com vínculo conferido, teste local imediato após verificações, fixes de revisão por incremento patch e homologação individual.

O campo Status do Projeto MyHub não pode ser lido/alterado pelo conector disponível; não há `gh`, token ou credential helper local. Leitura pública da issue identifica apenas status nativo `Backlog`, sem projeto exposto. Transições do Project ficam pendentes de acesso ou ação externa seguida de leitura; comentários não as substituem. Demais riscos, decisões técnicas propostas e gates do titular estão no design; os 12 critérios de aceitação estão mapeados em [tasks](tasks.md).

Entrega em andamento: o PR documental #29 foi integrado pelo titular. A aplicação e o patch 1.4.1 reutilizam o PR compatível #30, `dev` → `main`, com `Closes #17` (fechamento somente no merge). O Status do Project permanece pendente por falta de ferramenta; o status nativo externo foi apenas verificado, sem equivalência presumida.
