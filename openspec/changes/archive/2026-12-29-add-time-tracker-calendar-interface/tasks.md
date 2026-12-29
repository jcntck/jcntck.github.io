# Tasks — Calendar Interface 1.4.1

Acompanhamento da [issue #17](https://github.com/jcntck/jcntck.github.io/issues/17). Entrega inicial 1.4.0 no PR #30; patch de revisão 1.4.1 autorizado pelo pedido de correções do titular. Caixas concluídas exigem evidências; revisão, produção e homologação permanecem separadas. Decisões D1–D7 e gates: [design](design.md). Requisitos: [calendário](specs/time-tracker-calendar/spec.md) e [integração](specs/time-tracker/spec.md).

## 1. Condições para aplicar e preparar a entrega

- [x] 1.1 Conferir branch `dev`, preservar alterações locais alheias e registrar versão alvo já aprovada `1.4.0`, novo pedido explícito de aplicação e homologação da 1.3.0; evidência: branch/head, declaração do titular e fontes no relatório, sem inferir aval de issue fechada ou CI verde.
- [x] 1.2 Identificar item/campo Status do Projeto MyHub e suas opções reais, atualizar conforme início/revisão e reler o valor; evidência: campo/opção/valor lido após cada mutação ou limitação explícita com pendência, sem substituir por comentário nem pelo status nativo da issue.
- [x] 1.3 Na implementação autorizada, alinhar `package.json` e versões do lockfile a 1.4.0 e selecionar só `add-time-tracker-calendar-interface` em `.release.json`; verificar `npm run check:release`, mantendo changes arquivadas anteriores fora da entrega atual.

## 2. Projeção de apresentação e contrato temporal

- [x] 2.1 Acrescentar operações civis de hora/offset/transição necessárias ao modelo visual, implementadas no adapter temporal existente e injetáveis; verificar testes de conversão UTC/zona, DST New York março/novembro e fronteiras arquiteturais sem import físico no domínio/aplicação.
- [x] 2.2 Compor consulta de semana/dia usando o projetor existente, agrupando Daily Tasks por data/fuso de origem e deduplicando por referência; verificar cinco padrões da #16, exceção de fora da janela, conclusão, alteração de zona, limites exclusivos e registros/outbox invariantes em consultas repetidas (AC-03/05).
- [x] 2.3 Calcular fragmentos por dia/transição e faixas de sobreposição determinísticas, preservando identidade e bordas reais; verificar domingo 23:00–segunda 01:00, corte na janela, três sobrepostos/adjacência, hora repetida/inexistente e ocorrência com `issue`, sem duplicar ou inventar intervalo (AC-10).
- [x] 2.4 Derivar próxima previsão com busca finita/cache até 366 dias e relógio injetável, sem incluir tarefas sem horário, cancelados, inválidos ou execução inferida; verificar empates, candidato fora da semana aberta, ausência no horizonte, passagem do início e meia-noite sem gravação (AC-04).
- [x] 2.5 Registrar políticas de exibição, fusos, Daily Tasks, DST, próxima previsão e limites de consulta em `docs/time-tracker-calendar-contract.md`, indexado em `docs/README.md`; verificar links e correspondência dos exemplos com testes 2.1–2.4.

## 3. Editor de planejamento compartilhado

- [x] 3.1 Extrair campos, construção de comando, baseline e fluxo de revisão/confirmação de `ScheduleManager` para editor compartilhado, preservando gerenciamento de séries/histórico/filtros/paginação; verificar integração pelos dois pontos de entrada com os mesmos comandos e ausência de gravação ao abrir/fechar (AC-08/09/12).
- [x] 3.2 Aceitar propostas create/edit com data/intervalo e somente atividades Active compatíveis; manter cadastro prévio e precisão de minuto; verificar Time Block 09:07–10:13, Daily Task sem horários, lista sem elegíveis e validações de campos/modo sem cadastros fictícios (AC-05/06/08).
- [x] 3.3 Exigir seleção explícita dos três escopos em série e apresentar corte, nova âncora/dia mensal e exceções preservadas na revisão; verificar somente esta/esta e futuras/todas aplicáveis, histórico e fatos de teste intactos, e cancelar revisão sem operação (AC-09).
- [x] 3.4 Integrar cancelamento individual contextual e aviso não bloqueante de sobreposição, mantendo encerramento de série na área existente; verificar cancelamento confirmado/abortado, reload/histórico, adjacência e conflito overnight sem realocação automática (AC-09/10).
- [x] 3.5 Proteger confirmação com `execute`, baseline/identidade, bloqueio enquanto salva e rascunho recuperável só na conta atual; verificar mudança de registros/aba, mudança apenas de metadados, erro local, conflito, dupla confirmação e logout durante operação (AC-12).
- [x] 3.6 Implementar diálogo e erros acessíveis com foco inicial/retorno, Tab, Escape e nomes associados; verificar teclado e toque nos dois pontos de entrada e atualizar o contrato de calendário com o fluxo de confirmação/cancelamento (AC-08/11).

## 4. Página e consulta visual responsiva

- [x] 4.1 Integrar rota privada `/time-tracker/calendar`, submenu e entrada padrão coerente com retorno de login/raiz/fallback; verificar rotas direta/restaurada, sessão ausente/expirada, logout e preservação de destinos explícitos e das quatro seções atuais (AC-12).
- [x] 4.2 Construir toolbar, semana segunda–domingo, grade de 24h, cabeçalhos e rolagem inicial/Hoje; verificar desktop com limites de mês/ano, navegação e scroll preservado em relógio/sync, incluindo reduced motion (AC-01/03).
- [x] 4.3 Construir visão diária e seletor semanal por largura útil, com navegação diária/semanal e criação por formulário; verificar 390px, largura intermediária, transição de layout, data selecionada preservada e alvos de 44px sem overflow (AC-02/03/06).
- [x] 4.4 Apresentar Daily Tasks acima da grade, Time Blocks tracejados, faixas/continuação e acesso por detalhes/editor (lista visível retirada na revisão 1.4.1); verificar dados densos, títulos longos, blocos curtos, tarefa em outro fuso, avisos/offsets e ausência de preenchimento ou controles de execução #18 (AC-05/10/11).
- [x] 4.5 Integrar relógio/Hoje/linha atual e resumo de próxima previsão, com timers limpos e atualização em retorno à aba; verificar meia-noite, semana distante, não deslocamento espontâneo e cache sem polling remoto (AC-04).
- [x] 4.6 Apresentar estados carregando, vazio, sem base, sem atividade elegível, pendência, erro e conflito com ações reais; verificar consulta quando utilizável, bloqueios de gravação, indicação local/remota e limpeza na troca de identidade (AC-12).
- [x] 4.7 Aplicar tokens de tema, foco/nomes, controles sem dependência de hover/cor e acesso por detalhes/editor; verificar claro/escuro, zoom 200%, teclado completo e capturas desktop/celular; documentar layout/fluxos finais no contrato e roteiro de entrega (AC-01/02/11).

## 5. Interações desktop e alternativas de toque/teclado

- [x] 5.1 Implementar seleção em área vazia por clique/arraste com coordenadas de scroll, normalização e passos de 15min; verificar arraste normal/inverso, mínimo 15min, fim 24:00, criação só em Time Block Active e formulário preenchido sem commit (AC-06).
- [x] 5.2 Implementar movimento por dia/início e resize de bordas reais, preservando duração ou borda não manipulada conforme D6; verificar encaixe em 15min, intervalo original com minutos, fragmento overnight, scroll durante gesto e proposta convertida ao fuso de origem (AC-07/10).
- [x] 5.3 Implementar detalhes no clique, edição única no double click e toque direto ao editor, sem conflito com drag; verificar sequência real de clique/double click, supressão só após gesto, não criação na grade subjacente e fluxo equivalente por botão/teclado (AC-08).
- [x] 5.4 Encerrar gestos por Escape, pointercancel/perda de captura, navegação, alteração de layout/zona/base ou identidade; verificar que registros/fila permanecem iguais e formulários não reaparecem em outra conta, com orientação de formulário em DST/intervalo não representável (AC-07/11/12).
- [x] 5.5 Cobrir gestos em Playwright desktop e fluxos sem gestos no celular/teclado, incluindo confirmar/cancelar, escopos e avisos; verificar matriz AC-06–11 e registrar capturas sintéticas e instruções de interação no relatório/contrato, sem dados pessoais.

## 6. Integração, verificações e entrega para teste

- [x] 6.1 Testar integração entre Calendário e Planejamentos: criar/editar/cancelar num e reabrir no outro; verificar identidades/snapshots, histórico, edição por minuto, escopos e aviso de sobreposição coerentes, sem duplicar regras (AC-08–10/12).
- [x] 6.2 Verificar persistência integral offline/reload e reconexão/segundo contexto com IndexedDB real e transporte controlado, falha local e conflito; provar ausência de escritas novas por consulta/gesto/cancelamento distinguindo retomada de fila anterior; conferir regressão de autenticação, Conexão e Mangás (AC-03/07/12).
- [x] 6.3 Medir projeções/gestos com 200 blocos na semana e 1.000 séries abertas, clock controlado e instrumentação sem dados pessoais; registrar ambiente, custo, cache, quantidade de consultas e responsividade, garantindo que navegação e confirmação permaneçam operáveis sem expansão ilimitada.
- [x] 6.4 Executar checks pertinentes da aplicação em Node 22: instalação pelo lockfile, lint, tipos, testes, build, Playwright e coerência de release; validar OpenSpec estrito, documentação/links e diff; registrar resultados e SHA completo em `docs/releases/1.4.0.md`, sem converter testes controlados em homologação real.
- [x] 6.5 Após checks locais, abrir imediatamente PR `dev` → `main` (ou atualizar um compatível, conferindo o diff completo), associar formalmente #17 por `Closes #17` e confirmar vínculo/efeito de fechamento no merge; entregar roteiro local para AC-01–12 e registrar transição real de Status para opção de revisão existente ou a limitação pendente.
- [x] 6.6 Acompanhar Dev até término no SHA atual, atualizar relatório/PR com execução e resultado efetivos e reler metadados/Status; verificar que CI verde significa pronto para revisão, sem merge automático pelo agente.

## 7. Revisão do titular, produção e homologação

- [ ] 7.1 Aguardar teste local e registrar decisão/pendências do titular; para cada correção da aplicação solicitada após PR de teste, incrementar patch em pacote/lockfile/alvo, entregar no mesmo PR, atualizar roteiro/evidências e acompanhar novos checks no head completo. Sem feedback registrado, não marcar homologação.
- [x] 7.2 Após merge exclusivo do titular, acompanhar Prod do commit final e conferir tag imutável `v<versão>`, seu SHA, `version.json` e URL real `https://jcntck.github.io/#/time-tracker/calendar`; registrar execuções/resultados e coerência da versão com a change efetivamente entregue.
- [ ] 7.3 Registrar separadamente produção, teste real desktop/celular/Google/Drive entre dispositivos e homologação explícita, custos/cotas observados e eventuais testes não feitos; conferir estado da issue e Status real após ações externas sem atribuir a si alterações apenas verificadas. Não liberar #18 por inferência.

## 8. Correções solicitadas pelo titular — 1.4.1

- [x] 8.1 Alinhar alvo/pacote/lockfile a 1.4.1 e registrar os sete ajustes autorizados nas specs/design/contrato, preservando evidências históricas e mudanças locais alheias; verificar OpenSpec e release.
- [x] 8.2 Usar toda a largura útil, destacar agora/próxima/Drive antes dos controles, remover lista de ações mantendo teclado/detalhes e avisos de inválidos, aplicar cores/responsividade pontuais também a módulos anteriores; verificar navegador amplo/celular, temas/zoom e capturas sintéticas (pedidos 1/2/5/6; AC-01/02/04/11/12).
- [x] 8.3 Localizar datas/horas e nomes de fuso, usar select exato nos dois pontos de entrada do editor, preservar zonas/aliases e dias civis; verificar testes unitários e navegador, persistência/reabertura e regressão de Scheduling (pedidos 3/4/7; AC-05/08/09/12).
- [x] 8.4 Executar checks pertinentes, registrar resultados/roteiro/limitações em docs/releases/1.4.1.md, enviar ao mesmo PR #30 dev → main após checks locais, reler vínculo Closes #17 e acompanhar CI no SHA atual até término; nenhuma homologação, merge, deploy ou Status do Project presumido.

## Matriz de aceitação e verificações

| Critério da #17 | Tarefas | Evidência exigida |
| --- | --- | --- |
| AC-01 — semana desktop/24h/scroll | 4.2, 4.7 | Navegador desktop: segunda–domingo, 00–24h, scroll inicial e Hoje. |
| AC-02 — dia mobile/seletor/toque | 4.3, 4.7 | Navegador 390px e largura intermediária; navegação de toque sem overflow. |
| AC-03 — navegação sem materialização/escrita | 2.2, 4.2–4.3, 6.2 | Limites de mês/ano, exceção externa, snapshots/registros/outbox/requests invariantes sem pendência inicial. |
| AC-04 — agora/linha/próxima | 2.4, 4.5 | Relógio controlado, meia-noite/retorno, próximo bloco fora da semana e horizonte explícito. |
| AC-05 — tarefas próprias/previsão tracejada | 2.2, 3.2, 4.4 | DOM/capturas: tarefa sem duração, bloco tracejado e nenhuma execução simulada. |
| AC-06 — seleção 15min/atividade cadastrada | 3.2, 4.3, 5.1, 5.5 | Pointer real, seleção inversa, formulário compatível e alternativa por botão/toque. |
| AC-07 — mover/resize/propor/confirmar/cancelar | 5.2, 5.4–5.5, 6.2 | Antes da confirmação e após cancelamento/interrupção, nenhum commit; confirmação única válida. |
| AC-08 — clique/double click/toque/minutos | 3.1–3.2, 3.6, 5.3, 6.1 | Edição única 09:07–10:13 preservada; detalhes e ações disponíveis por teclado. |
| AC-09 — escopo/cancelamento/histórico #16 | 3.3–3.4, 6.1 | Três escopos/corte/exceções, cancelamento confirmado e histórico recuperado após reload. |
| AC-10 — sobreposição/overnight | 2.3, 3.4, 4.4, 5.2, 6.1 | Faixas acionáveis, aviso não bloqueante, adjacência, continuação e identidade única. |
| AC-11 — temas/teclado/toque/formulário | 3.6, 4.4, 4.7, 5.4–5.5 | Claro/escuro, foco/retorno, zoom, toque sem arraste, nomes completos, detalhes e formulários. |
| AC-12 — salvar/reload/sem regressão | 3.5, 4.1, 4.6, 6.1–6.2 | IndexedDB real, base por conta, pendência/reconexão, erro/conflito, rotas e módulos atuais. |

## Workflow follow-up

- Somente com pedido de arquivamento e gates cumpridos: sincronizar deltas preservando cenários anteriores, validar, mover a change com `.openspec.yaml`, ajustar links e `.release.json` para `archivedChanges`.
- Entregar fechamento administrativo por PR documental em dev → main, sem novo incremento/tag/deploy nem alteração de `docs/release.json` apenas pelo arquivo; atualizar relatório/issue com evidências e decisão do titular e conferir ausência de change ativa indevida.
- Acesso ao Status do Project MyHub continua pendente: nenhum valor desse campo foi alterado ou confirmado pelo agente. A leitura inicial mostrou status nativo `Backlog`; na entrega 1.4.0 foi verificada mudança externa para `In progress`, sem identificação do Project. A tarefa 1.2 registra essa limitação conforme sua alternativa explícita; não representa mutação realizada nem conclusão por comentário.

## Fechamento administrativo — 2026-12-29

O titular integrou o PR #30 no SHA `7575553f7584548f3fb85a696188b9c49cdfa36c` e autorizou sincronizar/arquivar após aprovação do CI, mantendo verificações manuais não relatadas como pendentes. Dev 52613550691 foi aprovado no head entregue; Prod 52615854852, tentativa 2, foi aprovado no SHA do merge. Tag v1.4.1, version.json, página real e recursos de entrada foram conferidos no mesmo commit. Evidências no [relatório 1.4.1](../../../../docs/releases/1.4.1.md).

A tentativa 1 de produção foi cancelada durante downloads lentos do APT; a recuperação reexecutou a validação no mesmo SHA, sem mudar aplicação ou workflow. O smoke público teve 7 cenários aprovados e 1 instável que passou no retry automático; 54 cenários privados/fixtures foram dispensados no site real. As duas fontes citadas pela tentativa instável responderam HTTP 200 na conferência independente.

Os quatro artefatos de planejamento estão completos. A tarefa 7.2 tem evidência efetiva. As tarefas **7.1 e 7.3 continuam abertas** quanto aos testes locais/manuais não relatados, uso de Google/Drive entre dispositivos físicos, leitor de tela, cotas reais e homologação funcional. O feedback de layout, os fixes e o merge foram registrados, mas não são substitutos desses testes. Arquivamento administrativo autorizado com essas pendências: não declarar 39/39 concluídas nem liberar #18.

O status nativo externo da issue foi apenas verificado como Done após o merge. O campo Status do Project MyHub continua inacessível às ferramentas; nenhuma mutação desse campo foi feita pelo agente. Comentários e corpo da issue não substituem o campo.
