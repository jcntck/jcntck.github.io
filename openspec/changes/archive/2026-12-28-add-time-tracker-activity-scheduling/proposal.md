# Proposal — Activity Scheduling

## Why

O catálogo entregue em 1.2.2 permite reutilizar atividades, mas ainda não permite planejar a rotina. A issue [#16](https://github.com/jcntck/jcntck.github.io/issues/16) acrescenta planejamentos eventuais e recorrentes, preservando exceções e histórico para o calendário, os apontamentos e as análises das próximas entregas.

## Version

`1.3.0`, aprovada pelo titular na issue #16. A aplicação atual permanece em `1.2.2` durante este planejamento. Pacote e lockfile serão atualizados somente na implementação desta change.

## What Changes

- Acrescentar página privada Planejamentos, independente do calendário, para consultar séries e ocorrências, cadastrar, editar em três escopos, remarcar e cancelar com confirmação.
- Planejar atividades previamente cadastradas e Active, herdando modalidade e Fixed/Flexible. Daily Task tem data; Time Block tem intervalo, inclusive atravessando meia-noite.
- Suportar eventual, diária, semanal, quinzenal ancorada na semana da data inicial e mensal com ajuste ao último dia e retorno ao dia original.
- Projetar apenas a janela consultada, com identidade estável, datas civis e fuso de referência explícitos e instantes absolutos UTC. Preservar versões aplicáveis ao passado e exceções sem materializar indefinidamente as ocorrências.
- Integrar configurações e compromissos individuais às proteções cadastrais existentes: modalidade/flexibilidade, exclusão, conclusão e períodos de reativação.
- Sinalizar sobreposições planejadas sem bloquear gravação nem realocar atividades. Disponibilizar contratos reutilizáveis para #17–#20, sem implementar essas features.
- Reutilizar Repository, IndexedDB, documento próprio no Drive, transações, revisões e resolução de conflitos da #15; preservar falhas recuperáveis e isolamento por conta.

## Capabilities

### New Capabilities

- `time-tracker-scheduling`: configurações, recorrência, projeção temporal, identidade, vigência, exceções e gerenciamento de planejamentos.

### Modified Capabilities

- `time-tracker`: incluir a capacidade de planejamento e seu submenu entre as funções disponíveis, mantendo os controles das próximas etapas indisponíveis.

Os requisitos existentes de `time-tracker-storage` e `time-tracker-activities` já exigem preservação histórica, integridade e bloqueios por dependências. A implementação concretizará esses contratos com os registros de planejamento; não será criada uma segunda política divergente.

## Impact

- Fontes funcionais: os quatro documentos em [docs/product/time-tracker](../../../../docs/product/time-tracker/README.md), especialmente BR-010–025, BR-054, BR-059, BR-064–073 e UF-02/UF-07, e AC-01–12 da #16. Os caminhos relativos desta change são detalhados no design.
- Código futuro: domínio/projeção/validação, serviço de aplicação, integração cadastral e codec em `src/modules/time-tracker/`; composição em `src/shared/session/hub.ts`; submenu, página, formulários e estilos do shell.
- Uma biblioteca de calendário civil/fuso isolada por port será acrescentada na implementação; não será contratado serviço nem alterado o plano gratuito. Não haverá acesso ao Google Calendar.
- Testes de domínio, contratos, transação, codec/mescla e navegador em desktop/celular cobrirão os doze critérios; apontamentos e relatórios serão exercitados apenas por fixtures de contrato quando necessário.
- Esta entrega cria somente artefatos OpenSpec em `dev`, por PR para `main`. Não altera pacote, seleção de release ou `docs/release.json`, não publica a aplicação e não solicita tag documental. A implementação exige novo pedido e conferência do aceite anterior registrado em `docs/releases/1.2.2.md`.
- Na entrega implementada, abrir imediatamente o PR `dev` → `main` após verificações locais, fornecer roteiro de teste e aguardar revisão. Cada fix da aplicação relatado nesse ciclo incrementará patch em pacote, lockfile e alvo desta change. O titular fará o merge; produção validará o commit final, criará `v<versão-final>` e publicará pelo workflow existente. A etapa seguinte dependerá de homologação explícita.
