# Tasks — Time Tracking 1.5.1

Implementação da [issue #18](https://github.com/jcntck/jcntck.github.io/issues/18), autorizada após homologação explícita da 1.4.1 pelo titular. As caixas concluídas exigem evidência; revisão, produção e homologação ainda não realizadas permanecem abertas. [Design D1–D10 e gates](design.md); specs de [execução](specs/time-tracker-tracking/spec.md), [calendário](specs/time-tracker-calendar/spec.md) e [entrada privada](specs/time-tracker/spec.md). Dependências de Storage, Activities e Scheduling permanecem vigentes.

## 1. Condições para aplicar e preparar a versão

- [x] 1.1 Conferir `dev`, preservar mudanças locais alheias, reler issue/fontes e alvo aprovado 1.5.0; obter pedido explícito de aplicação e homologação funcional da 1.4.1. Verificar por branch/head e declaração do titular registrada; issue fechada/CI/arquivo anterior não satisfazem homologação.
- [ ] 1.2 Identificar o item/campo Status e opções reais do Project MyHub ou Status nativo efetivamente utilizado, providenciar capacidade de leitura/escrita e transitar para a opção existente de andamento; reler valor e registrar ação/ator. Registrar separadamente a correção pendente do Target Version estruturado 1.0.0 para o alvo aprovado 1.5.0. Enquanto faltar ferramenta/autenticação, manter pendências explícitas sem declarar mutação ou concluir esta tarefa.
- [x] 1.3 Na implementação autorizada, alinhar `package.json`, `package-lock.json` e alvo a 1.5.0 e selecionar exclusivamente esta change em `.release.json`, preservando archivedChanges. Verificar `npm run check:release` e diff; não ativar próxima feature ou alterar cobrança.

## 2. Modelo factual, tempo civil e contratos puros

- [x] 2.1 Tipar TimeEntry no payload v1 e compor regras de tracking com schedulingRules, usando os mesmos validadores no controlador/codec/IndexedDB. Verificar round-trip aberto/fechado/vínculo, campos compatíveis, fixtures antigas e teste arquitetural sem APIs físicas em domínio/aplicação (D1/D2; AC-01/08/13).
- [x] 2.2 Validar instantes não futuros na mutação, fim posterior e exclusividade no estado completo; retornar identificação legível dos intervalos conflitantes. Verificar clock fixo, igualdade com agora, fim igual/menor, aberto + fechado, sobreposição fora da tela, adjacência, autoexclusão do registro editado e sobreposição planejada permitida (D2; AC-02/04/09).
- [x] 2.3 Estender port/adapter civil para entrada factual com lacuna rejeitada e escolha de offset repetido; manter política compatible da previsão. Verificar New York 14/03/2027 02:30 e 07/11/2027 01:30, UTC/Brasília, duas datas de overnight e troca de fuso sem reescrever fatos (D3; AC-04/07).
- [x] 2.4 Implementar associação auto/explicit/spontaneous por projetor existente, identidade e contexto D4. Verificar zero/uma/várias candidatas, Time Block na borda inclusiva/exclusiva, overnight, Daily Task em outra zona, remarcação externa, cancelamento/issue, referência de outra atividade rejeitada e seleção explícita fora do horário (AC-01/05/06).
- [x] 2.5 Implementar duração/interseção e contratos de contagem/dias distintos sem persistir projeções nem entregar relatórios. Verificar 23:00–01:00, término exato à meia-noite, dois apontamentos no dia, fronteiras semana/mês/ano, leap day e dias de 23/25h; aberto fornece só parcial até agora (D10; AC-07/12).
- [x] 2.6 Criar `docs/time-tracker-tracking-contract.md`, indexado em docs/README.md, com UTC, bordas, precisão, fusos, associação aprovada e fórmulas de 2.1–2.5. Verificar links e correspondência dos exemplos com os testes do domínio, sem tratar contrato planejado como evidência publicada.

## 3. Casos de uso de execução, correção e exclusão

- [x] 3.1 Adicionar serviço de tracking e composição no Hub com preparação sem escrita e comandos start/stop/createClosed/correct. Verificar horário atual capturado na confirmação, ajuste retrospectivo, no máximo uma execução aberta, clique repetido, término no mesmo registro, retomada com novo ID e ocorrência compartilhada sem duplicar atividade (D1/D5; AC-01/02/03/05).
- [x] 3.2 Aplicar baseline de documento/registros, guardas de revisão e commit integral; preservar rascunho só da conta atual e não gravar no-op/cancelamento. Verificar edição de outra aba, metadados de confirmação sem alteração de registros, corrida de dois starts, falha local sem fila parcial e precisão UTC intacta ao salvar sem mudança ou editar só uma borda (D2/D3/D5; AC-04/09/13).
- [x] 3.3 Implementar exclusão com tombstone/nova revision/previousRevision e dupla confirmação vinculada à base. Verificar cancelamento de ambas as etapas sem operação, falha local, aberto liberado somente no sucesso, payload recuperável e nenhuma remoção física/expurgo (D6; AC-10).
- [x] 3.4 Aplicar guardas em serviço/transição para impedir nova entrada retroativa/start/retomada de Completed, permitir correção/exclusão de histórico fechado e impedir reabertura; preservar Activity e períodos de conclusão. Verificar também conclusão com entrada aberta e criação por commit genérico, sem rejeitar histórico remoto fechado válido (D2; AC-11/13).
- [x] 3.5 Documentar comandos, baseline, no-op, preservação de precisão, dupla confirmação e histórico Completed no contrato de tracking. Verificar integração serviço/controlador com prévia sem escrita, erro por conflito e associação revalidada se Agora cruza borda antes de confirmar (D4/D5; AC-01/03/06/09/10/11).

## 4. Persistência, recuperação e reconciliação reais

- [x] 4.1 Exercitar ciclo de entrada aberta em IndexedDB real: offline com base inicializada, reload, retomada após autorização, A confirma no remoto controlado, B relê/encerra e A relê o encerramento. Verificar mesmo UUID/início e fila durável, sem token persistido ou checkout automático (D7; AC-08/13).
- [x] 4.2 Cobrir check-in/out/correção/exclusão em falha local, resposta perdida, recibo reconhecido, falha de confirmação e edição durante envio. Verificar efeitos únicos, somente operações comprovadas removidas da fila e pendência posterior preservada; atualizar documentação de recuperação/custos sem prometer envio com app fechado (AC-03/10/13).
- [x] 4.3 Integrar apresentação factual de conflitos no painel de Sincronização existente. Verificar dois abertos, intervalos sobrepostos entre IDs distintos, correções divergentes no mesmo ID, conclusão concorrente com start, adiar/cancelar após reload, seleção inválida bloqueada e válida revalidada antes de publicar, sem cascata ou escolha por clock (D7; AC-09/11/13).
- [x] 4.4 Cobrir tombstone contra cópia antiga com base conhecida, sem base confiável e exclusão versus edição concorrente, inclusive receipt até a exclusão e retry após resposta perdida. Verificar não ressurreição silenciosa, versões de recuperação, segunda confirmação de descarte no painel e retenção dos marcadores (D6; AC-10/13).
- [x] 4.5 Atualizar `docs/time-tracker-storage-contract.md` para os fluxos reais da 1.5.0 e conferir compatibilidade/isolamento: codec, conta A/B, resposta tardia, formato desconhecido, clock receptor atrasado e preservação dos dados de Mangás. Verificar testes de adapters/controlador e registros de chamadas sem polling, cobrança ou dados privados (D2/D7; AC-08/13).

## 5. Consulta privada e formulários acessíveis

- [x] 5.1 Criar rota/submenu Apontamentos, preservar Calendário padrão e demais seções; consultar por interseção/atividade, ordem estável, paginação de 20 e resumo ativo independente. Verificar acesso direto/restauração/login/logout, 21 itens em duas páginas, reset por filtro, intervalo atravessando período e execução antiga fora da janela (D8; AC-07/08/13).
- [x] 5.2 Criar formulário compartilhado Iniciar/Finalizar/Registrar intervalo/Corrigir, com revisão, duas datas, fuso legível, Agora versus horário editado e seleção de ocorrência. Verificar três entradas planejada/Daily Task/espontânea, ambiguidade resolvida ou espontâneo, ajustes de minuto, preservação de segundos/milisegundos e retomada explícita (D3/D4/D8; AC-01/03/04/05/06).
- [x] 5.3 Integrar exclusão em duas confirmações com resumo de atividade, intervalo/aberto e recuperação; reiniciar confirmação se base mudar. Verificar cancelar cada etapa, dupla submissão, tombstone após reload e histórico Completed editável/excluível sem reativação (D6/D8; AC-10/11).
- [x] 5.4 Mostrar carregamento, vazio, sem base, pendência, desconexão, falha e conflito com ações reais; manter leitura utilizável e bloqueios necessários. Verificar erro local preservando formulário, falha remota após sucesso local, nova base exigindo revisão e limpeza de rascunhos/execução na troca de conta (AC-08/09/13).
- [x] 5.5 Aplicar padrões de diálogo/foco/labels/erros/retorno, temas e toque sem gestos; verificar Playwright desktop/mobile, teclado completo, Escape, zoom 200%, nomes longos e seleção de offsets, sem overflow e sem cadastro inline/Quick Actions (D8; AC-01/04/10/11).
- [x] 5.6 Documentar fluxos e roteiro de operação em `docs/time-tracker-tracking-contract.md`, com estados locais/remotos e recuperação após reload, validando links e capturas sintéticas claro/escuro em desktop/celular. Diferenciar capturas de homologação real (AC-01/03/04/08/10/11/13).

## 6. Calendário de execução real e duração parcial

- [x] 6.1 Adicionar modelo factual separado de Occurrence e fragmentação por dia/transição, usando interseção e identidade estável. Verificar UTC/Brasília/New York, hora repetida, overnight/limite semanal, entrada espontânea e retomadas sem duplicação nem escrita de consulta (D9/D10; AC-05/07/12).
- [x] 6.2 Renderizar execução preenchida com rótulos próprios e preservar dados da previsão; manter Daily Task sem duração prevista e intervalos acessíveis. A revisão 1.5.1 (9.2) substitui a previsão vinculada na tela. Verificar previsto 09:00–10:00 versus real 09:15–10:20, múltiplas entradas por ocorrência, títulos longos/blocos curtos e ausência de aviso de sobreposição real entre fato e previsão (AC-05/12).
- [x] 6.3 Integrar resumo ativo antes dos controles com início, duração parcial e Finalizar/Corrigir, independente do período; atualizar clock/visibilitychange sem persistência. Verificar fim previsto, meia-noite/dias, reload, clock retrocedendo, duração inicial zero, semana distante e nenhuma alteração de scroll/fila/registros causada pelo relógio (AC-03/07/08/12).
- [x] 6.4 Conectar Iniciar em bloco/tarefa e consulta/correção de fatos ao mesmo formulário da página Apontamentos; preservar editor de planejamento por toque e evitar diálogos concorrentes. Verificar teclado/toque, transição editor → execução sem salvar previsão, referência correta, cancelamento sem commit e eventos de fato sem drag/resize/criação subjacente (D8/D9; AC-01/04/06/12).
- [x] 6.5 Verificar regressão de calendário/planejamento: cinco padrões, três escopos, cancelamentos, previsão histórica e referências após correção/exclusão de fatos; registrar capturas desktop/mobile nos dois temas e operação por teclado/zoom com ambas as camadas acessíveis (AC-05/07/11/12/13).
- [x] 6.6 Atualizar `docs/time-tracker-calendar-contract.md` e contrato de tracking com execução ativa/finalizada, acesso aos fatos, limites temporais e distinção planejamento/execução. Verificar textos, links e exemplos contra 6.1–6.5, sem anunciar funcionalidades #19/#20 (AC-07/12).

## 7. Integração final, checks e entrega para teste

- [x] 7.1 Consolidar matriz AC-01–AC-13 em testes integrados/browsers e roteiro manual; medir com 10.000 entradas/200 itens visuais e aberto antigo, registrando ambiente, tempo de consulta/renderização e número de escritas. Verificar janela finita, operação responsiva, nenhuma intenção nova por navegar/clock e preservação de Auth/Conexão/Mangás (D9; AC-07/08/12/13).
- [x] 7.2 Rodar checks da aplicação autorizada em Node 22: instalação pelo lockfile, lint, tipos, testes, build, Playwright; executar release/OpenSpec estrito/documentação/links/diff. Verificar resultados por comando e SHA completo, versões alinhadas e somente esta change selecionada, registrando limitações em `docs/releases/1.5.0.md` e índice.
- [x] 7.3 Após checks locais, abrir imediatamente PR dev → main ou atualizar compatível conferindo diff completo e versões; configurar vínculo formal #18 e `Closes #18`, verificar vínculo e explicitar fechamento no merge. Entregar instruções Node 22/npm/URL local e roteiro AC-01–13; registrar Status de revisão real por mutação e releitura, ou deixar a atualização como pendência explícita.
- [x] 7.4 Acompanhar Dev até término no SHA completo atual e registrar PR/execução/resultado; conferir origem dev, versão e diff completo por nova leitura. CI verde significa pronto para revisão, sem merge/auto-merge pelo agente; não marcar produção ou homologação como realizadas.

## 8. Revisão do titular, publicação e homologação

- [ ] 8.1 Aguardar e registrar teste local/decisão do titular; em cada fix de aplicação pedido após o PR de teste, incrementar patch em pacote/lockfile/alvo no mesmo PR, atualizar roteiro/evidências e acompanhar checks do novo head. Verificar que alterações administrativas isoladas não geram incremento e que ausência de feedback permanece pendência.
- [x] 8.2 Depois do merge exclusivo do titular, acompanhar Prod do SHA final e conferir tag imutável `v<versão>`, SHA da tag, version.json e URL real `https://jcntck.github.io/#/time-tracker/entries`; registrar execução efetiva e coerência com pacote/lockfile/change. Não mover tag, alterar versão em produção nem inferir sucesso de deploy a partir do Dev.
- [ ] 8.3 Executar/registrar com o titular o roteiro real em computador/celular e mesma conta Google/Drive: A inicia/confirma, B recupera/encerra/confirma, A recupera fim; refresh, offline/reconexão, correção e exclusão sem ressurreição. Registrar resultados/cotas/recursos gratuitos, testes não feitos, homologação explícita ou pendências; reler issue/Status após ações externas distinguindo autoria. Não liberar #19 por fechamento automático.

## Matriz de aceitação e evidências

Cada critério mantém o ID da issue #18. Nomes de requisitos referem-se às specs desta change; Storage/Activities/Scheduling mantêm obrigações já vigentes.

| Critério | Requisitos e decisões | Tarefas | Verificação exigida |
| --- | --- | --- | --- |
| AC-01 — check-in planejado, Daily Task e espontâneo | Iniciar e encerrar; Associar; D4/D5/D8 | 2.1, 2.4, 3.1, 3.5, 5.2, 6.4 | Três fluxos no navegador, Agora/ajuste, referência correta e único commit. |
| AC-02 — impedir segundo ativo | Iniciar e encerrar; Validar intervalos; D2 | 2.2, 3.1, 3.2 | Atividade atual indicada, mesmo ID não duplica, duas abas não confirmam dois starts. |
| AC-03 — check-out ajustável/duração | Iniciar e encerrar; Persistir; D2/D5 | 3.1, 3.5, 4.2, 5.2, 6.3 | Mesmo registro recebe fim ≤ agora e > início; duração derivada, falha local mantém aberto. |
| AC-04 — retroativo/correção válidos | Validar intervalos; Resolver entrada factual; Corrigir; D2/D3 | 2.2, 2.3, 3.2, 5.2, 5.5, 6.4 | Futuro, lacuna, fim não positivo e sobreposição rejeitados; offsets e precisão preservados. |
| AC-05 — vários apontamentos/retomada | Retomar; Associar; D1/D4 | 2.4, 3.1, 5.2, 6.1, 6.2, 6.5 | Duas entradas independentes para uma ocorrência, mesma atividade, consulta/reload sem perda. |
| AC-06 — associação 0/1/N | Associar; D4 | 2.4, 3.5, 5.2, 6.4 | Zero espontâneo; uma automática; várias exigem escolha/espontâneo; bordas e zonas controladas. |
| AC-07 — overnight/aberto além da previsão | Recuperar; Distribuir; Manter execução ativa; D2/D9/D10 | 2.3, 2.5, 5.1, 6.1, 6.3, 7.1 | Único ID; meia-noite/semana/mês/DST por interseção; aberto permanece sem escrita por clock. |
| AC-08 — reload e alternância sequencial | Recuperar; Persistir; entrada privada; D7 | 2.1, 4.1, 4.5, 5.1, 5.4, 6.3, 8.3 | IndexedDB real e dois contextos com remoto controlado; depois prova Google/Drive entre dispositivos físicos, separadamente. |
| AC-09 — conflito de correção | Validar intervalos; Corrigir; Bloquear reconciliação; D2/D5/D7 | 2.2, 3.2, 3.5, 4.3, 5.4 | Identificar registro conflitante, preservar rascunho e estado; inválido não chega à fila/remoto. |
| AC-10 — exclusão duplamente confirmada | Excluir; Persistir; D6 | 3.3, 4.2, 4.4, 5.3, 5.5 | Cancelar cada etapa não grava; tombstone, retry, cópia antiga e concorrência sem ressurreição silenciosa. |
| AC-11 — histórico Completed | Preservar histórico; Bloquear reconciliação; D2 | 3.4, 3.5, 4.3, 5.3, 6.5 | Corrigir/excluir histórico fechado sem reativar; novos apontamentos/retomada/reabertura impedidos. |
| AC-12 — calendário real sem apagar previsão | Separar tarefas; Representar execução; Substituir somente a previsão; Preservar rolagem; Manter execução ativa; D9/D10 | 2.5, 6.1–6.6, 7.1, 9.2–9.3 | Fato substitui a ocorrência vinculada; previsão salva, restauração após última exclusão, espontâneo/retomada/DST acessíveis; rolagem nativa sem realimentação nos dois layouts. |
| AC-13 — persistência/falhas/conflitos | Persistir; Bloquear reconciliação; D5/D6/D7 | 3.2, 3.4, 4.1–4.5, 5.4, 7.1, 7.2, 8.3 | Falha local/remota, outbox/receipt, dois abertos/sobreposição, adiar/resolver, isolamento e ausência de perda silenciosa. |

## Workflow follow-up

- Se solicitado arquivar após a entrega: conferir merge do titular, CI do SHA entregue, Prod, tag/SHA, versão e URL reais; sincronizar deltas preservando requisitos/cenários não modificados, validar e arquivar com `.openspec.yaml` e links corretos.
- Atualizar `.release.json` com archivedChanges, relatório e issue com evidências, decisão e limitações. Arquivamento não transforma testes manuais pendentes em aprovados, não libera #19 e não altera `docs/release.json` apenas para fechar a change.
- Entregar fechamento administrativo por PR documental dev → main sem incremento, tag adicional ou republicação. Status real continua exigindo campo/opções corretos e releitura; corpo/comentários não substituem a mutação.

## Evidências locais — aplicação 1.5.0

Aceite anterior explícito registrado no design e no relatório 1.4.1. Implementação, 312 testes Vitest, três arquivos Node, tipos/lint, contratos, carga de 10.000 entradas e regressão de navegador estão no [relatório 1.5.0](../../../../docs/releases/1.5.0.md). Registros distinguem a falha inicial de transporte, reexecução aprovada e verificações físicas não realizadas. Status real, teste do titular, merge/produção/tag/site e homologação da nova entrega continuam pendentes.

CI da entrega de aplicação: Dev 52845498327, success no SHA f81153861529469c255375ae5017fa9aad678297, com todas as etapas executadas. Vínculo formal e encerramento da #18 conferidos na leitura pública do GitHub. O CI de cada commit documental posterior também é acompanhado no head atual e registrado na descrição/checks do PR #32. Restam 1.2 e 8.1–8.3; não representam verificações concluídas.

## 9. Correções de revisão — 1.5.1

- [x] 9.1 Alinhar pacote, lockfile e alvo a 1.5.1; registrar decisão do titular nas specs/design/contratos. Verificar release/OpenSpec e preservar evidências anteriores da 1.5.0.
- [x] 9.2 Substituir visualmente previsões vinculadas por suas execuções, removendo faixas fixas Previsto/Real e preservando planejamento no armazenamento. Verificar referência exata, várias entradas, espontâneo, aberto sem duração, outros dias, overnight/DST, exclusão e próxima previsão por unitários e navegador nos dois layouts.
- [x] 9.3 Reproduzir o ciclo de scrollTop com rolagem nativa e corrigir a realimentação entre scroll/estado/efeito. Verificar roda/toque, ambos sentidos, posições próximas às bordas, atualização de relógio e base, restauração e Hoje; registrar evidência sem novas escritas de negócio.
- [x] 9.4 Executar checks pertinentes, registrar roteiro/evidências 1.5.1, enviar ao mesmo PR #32 e acompanhar Dev do SHA atual até terminar; verificar vínculo #18 e manter revisão/merge/produção/homologação com o titular.

Evidências da revisão 1.5.1: [relatório e roteiro](../../../../docs/releases/1.5.1.md), 316 testes Vitest/35 arquivos, três arquivos Node e 83 cenários distintos de navegador aprovados (três dispensados), com falhas ambientais preservadas e reexecuções aprovadas. 9.4 concluída após conferência do Dev 52864253236, success no head final d6600eb928565d39012b8adb04a86df0ea39af28. Prod 52869082063, tag v1.5.1 e site real conferidos no merge cee9935e0044aeaec0a01654eb1a3aa3498d6e7f. O PR #32 contém a execução e o SHA atuais. Status real e revisão/produção/homologação continuam pendentes.

## Arquivamento administrativo — 30/12/2026

Pedido explícito do titular: “Pode arquivar”. Artefatos 4/4 completos; tarefas 39/42. A conferência de Dev, merge pelo titular, Prod, tag e site real conclui 9.4 e 8.2. O Status nativo da #18 foi relido como Done após ação externa; o agente não o alterou.

Permanecem abertas 1.2 (capacidade de mutação e Target Version estruturado), 8.1 (aceite/testes do titular sem resultados específicos relatados) e 8.3 (Google/Drive entre dispositivos físicos, leitor de tela/cotas e homologação). O pedido autoriza o arquivo administrativo com essas limitações, sem presumir testes manuais nem liberar #19. Evidências de publicação, pendências e PR documental estão no relatório 1.5.1.
