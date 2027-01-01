# Tasks — Quick Actions 1.6.1

Aplicação autorizada em 31/12/2026 após homologação explícita da #18 pelo titular. Evidências e limitações: [relatório 1.6.0](../../../../docs/releases/1.6.0.md). Base: [proposal](proposal.md), [design D1–D8](design.md), [nova spec](specs/time-tracker-quick-actions/spec.md) e [delta do módulo](specs/time-tracker/spec.md). Marcar somente mediante a evidência indicada; CI, merge, publicação e homologação têm resultados independentes.

## 1. Gates e preparação da implementação

- [x] 1.1 Confirmar novo pedido de implementação e homologação funcional explícita da #18 pelo titular, registrando a fonte e os testes/limitações efetivamente declarados; o fechamento administrativo em 1.5.1 não satisfaz o gate.
- [x] 1.2 Conferir `dev`, árvore/diff completo e alvo aprovado `1.6.0` da #19; preservar trabalho local de terceiros e verificar PR `dev` → `main` existente antes de decidir reutilização compatível. Evidência: branch, SHAs, diff e decisão de PR registrados no relatório.
- [x] 1.3 Consultar novamente decisões/comentários das dependências e capacidade de escrita do Status nativo, identificando opções reais; alterar para andamento se disponível e reler. Se continuar indisponível, registrar separadamente valor apenas verificado e atualização pendente, sem marcar mutação como feita.

## 2. Preferências persistidas e contrato de compatibilidade

- [x] 2.1 Implementar tipo/validação do singleton de favoritas conforme D4, com UUIDs únicos, ordem e referências conhecidas inclusive tombstones; compor regras em controller, Repository, codec, Hub e fixtures. Verificar roundtrip de documento legado sem preferências, lista vazia/normal e rejeição sem perda de versão, identidade, duplicatas ou referências inválidas.
- [x] 2.2 Implementar adicionar/remover/mover em serviço com base revisada e um commit por alteração efetiva. Verificar testes de no-op, mais de vinte favoritas, movimentos entre páginas, abort local, reload e isolamento por conta, com registros e fila comparados.
- [x] 2.3 Resolver disponibilidade pelo cadastro atual e tratar favoritas como vínculo de conveniência: renomear/reclassificar preserva posição, Completed fica indisponível, reativação recupera posição, exclusão elegível conserva referência removível ao tombstone. Verificar testes de ciclo de vida sem alterar histórico/planejamento nem restaurar cadastro.
- [x] 2.4 Cobrir reconciliação de lista inteira e exibição compreensível no painel de conflitos. Verificar mescla independente com apontamentos, divergência de ordem, cancelamento/reload da resolução e seleção local/remota de lista completa; cliente 1.5.1 deve rejeitar escrita do novo tipo sem enviar documento reduzido.
- [x] 2.5 Atualizar documentação do contrato em `docs/storage-contract.md` e do usuário em `docs/product/time-tracker/`, distinguindo preferências, formato/compatibilidade e limites de garantia. Verificar links e correspondência com validadores e testes de 2.1–2.4, sem credenciais nem nova release documental por este motivo.

## 3. Seleção contextual sem persistência

- [x] 3.1 Implementar seletores puros de execução, Agora e Próxima conforme D2, reutilizando projeção finita e referências completas. Verificar relógio controlado em limites inclusivo/exclusivo, blocos atravessando dias, previsões sobrepostas/empatadas, canceladas/inválidas, Completed e horizonte anunciado de 366 dias.
- [x] 3.2 Implementar tarefas de hoje e evidência de atendimento D3 por referência completa ou atividade executada no dia civil/fuso. Verificar execução espontânea/aberta, duas séries, apontamento atravessando meia-noite, correção/exclusão da última evidência, remarcação, múltiplos fusos e dias DST de 23/25 horas sem fabricar vínculo ou duração prevista.
- [x] 3.3 Cachear projeções por base/fuso e atualizar em fronteira temporal, registros ou retorno à aba. Verificar contagem de projeções/chamadas com lista e séries extensas: ticks não expandem 366 dias repetidamente nem escrevem registros/fila/Drive; período navegável do calendário não muda hoje.
- [x] 3.4 Documentar a regra de tarefa atendida e janela de próxima previsão no produto e no roteiro da versão; verificar exemplos dos testes 3.1–3.3 e manter repetição por calendário/favoritas explicitamente disponível.

## 4. Comandos diretos e associação

- [x] 4.1 Criar serviço de Quick Actions e injetá-lo em Hub, reutilizando preparação/validação de Tracking; iniciar sem ativo e finalizar explicitamente usando agora, com seleção da própria ativa sem efeito. Verificar horário/precisão, duplo clique/callback repetido, relógio atrasado, destino Completed e regressão de bloqueio do segundo check-in no fluxo padrão #18.
- [x] 4.2 Implementar seleção explícita, auto e espontânea no fluxo rápido com a mesma regra de candidatas de #18; separar filtragem visual de elegibilidade de associação. Verificar zero/uma/várias candidatas, escolha e cancelamento sem escrita, favorita já atendida e início explícito fora do horário previsto.
- [x] 4.3 Guardar base revisada e comparar vínculo no instante final. Verificar mudança só de metadados remotos aceita, mudança real/conta rejeitada e transição de horário/dia que altera associação exige revisão sem gravação automática.

## 5. Troca local integral e cadastro espontâneo

- [x] 5.1 Preparar troca em memória conforme D6, capturando `t` uma vez e compondo checkout → check-in com uma `Operation`. Verificar identidade/início/vínculo da origem preservados, timestamps exatamente iguais com milissegundos, intervalos adjacentes e no máximo um aberto no estado durável.
- [x] 5.2 Provar atomicidade com falha de validação, revisão obsoleta, abort ao gravar registro posterior e abort ao gravar outbox; reler outro Repository após cada falha. Evidência: comparação do estado completo antes/depois sem cadastro, apontamento ou fila parcial, origem ainda ativa e erro local anunciado.
- [x] 5.3 Cobrir duas abas confirmando a mesma base, finalização concorrente, mudança de atividade/planejamento e identidade durante awaits. Verificar que apenas um commit elegível vence, nenhuma intenção é reaplicada sobre base factual nova e nenhum resultado é exibido/enviado na conta nova.
- [x] 5.4 Extrair preparação cadastral compartilhada sem persistência de ActivityService e compor atividade nova → início, ou checkout → atividade nova → início. Verificar nome/unicidade/categoria/critério, Daily Task inicial, Time Block com Fixed/Flexible obrigatório, modalidade imutável, cancelamento e abort sem atividade avulsa nem planejamento automático; manter testes CRUD existentes.
- [x] 5.5 Criar formulário mínimo e seletor de atividade existente, com caminho para Categorias/Catálogo/Planejamentos quando aplicável. Verificar browser e componentes: categoria ausente não cria dado fictício; campos são revisáveis antes da confirmação; existente preserva identidade e nova respeita confirmações da troca.
- [x] 5.6 Documentar operações compostas, confirmação final e recuperação no contrato/roteiro de entrega. Verificar a documentação contra os testes 5.1–5.5, sem afirmar transação no Drive, locking global ou homologação de testes sintéticos.

## 6. Painel e experiência acessível

- [x] 6.1 Compor painel único nas seis seções conforme D1, preservando páginas/entrada padrão e ações detalhadas; substituir resumo duplicado de Calendário/Apontamentos por integração com o painel. Verificar rotas privadas/restauração, base ausente, Drive desconectado e ausência do painel em Home/Mangás/Conexão.
- [x] 6.2 Implementar grupos contextuais/favoritas e gerenciamento com busca, páginas de vinte, mover por botões e estados vazios/indisponíveis. Verificar teclado/toque, 21 e lista extensa de favoritas, movimento entre páginas, nomes longos, tema claro/escuro, viewport mobile e ausência de overflow horizontal.
- [x] 6.3 Implementar duas etapas explícitas de confirmação de troca D5, com origem/destino/vínculo, foco contido, Escape/Cancelar e retorno. Verificar em browser cancelamento de cada etapa sem alterar records/outbox ou disparar escrita de troca, segunda confirmação única, revisão após contexto alterado e tecla Enter incidental sem salvar.
- [x] 6.4 Exibir estado real local/pendente/remoto/erro, busy e recuperação; estabilizar foco quando item some e evitar anúncios contínuos de duração. Verificar erro local preservando origem, falha remota mantendo destino salvo localmente, reload, foco no resumo e duração fora de live region contínua.
- [x] 6.5 Verificar integração de layout/relógio/sync com rolagem nativa do calendário e formulários detalhados. Evidência: Playwright desktop/mobile nos dois temas, capturas da entrega e roteiro manual; atualizações não roubam foco, reiniciam scroll ou alteram previsão.
- [x] 6.6 Atualizar instruções de Quick Actions e acessibilidade na documentação do produto e índice pertinente; conferir links e roteiro utilizável para iniciar/finalizar, favorita, troca cancelada/confirmada e cadastro espontâneo com/sem planejamento.

## 7. Integração de persistência e regressão

- [x] 7.1 Exercitar troca/favoritas com Drive indisponível, reload, reconexão, resposta perdida e recibo incompleto. Verificar queue durável com todas as transições, reconhecimento integral antes de remover operação, envio posterior independente preservado, nenhuma duplicação e mensagem de sucesso local distinta do remoto.
- [x] 7.2 Cobrir conflito remoto do conjunto, mescla de registros independentes, rejeição de união com dois abertos/sobreposição e recuperação da execução em dispositivo sequencial após confirmação. Evidência: testes de contrato/browser controlados e cópias preservadas; teste físico Google/Drive permanece separado em 9.3.
- [x] 7.3 Executar regressão integrada de calendário factual/rolagem, retomada/correção/exclusão #18, catálogo/planejamento, privacidade e Mangás/Conexão; verificar arquitetura sem domínio/aplicação dependentes de React/IndexedDB/Drive, sem novas permissões ou serviços pagos. Registrar resultados e qualquer dispensa justificada.

## 8. Checks e entrega da aplicação para teste

- [x] 8.1 Somente na implementação, alinhar `package.json`, campos de versão de `package-lock.json`, `## Version` da change e seleção exclusiva de `.release.json` a 1.6.0. Verificar `node scripts/check-release.mjs` e identificação pública gerada, mantendo propostas futuras fora da entrega.
- [x] 8.2 Executar instalação pelo lockfile, lint, tipos, testes, build/release, browser e OpenSpec estrito pertinentes ao diff completo. Registrar comandos/SHAs/resultados; nenhuma falha ou teste dispensado conta como sucesso. Nesta etapa de planejamento esses checks de aplicação não são executados.
- [x] 8.3 Abrir imediatamente o PR de aplicação `dev` → `main` após checks locais, ou reutilizar compatível informando motivo e atualizando título/descrição pelo diff inteiro. Verificar vínculo formal da #19 e `Closes #19`, explicitando fechamento no merge pelo titular; acompanhar Dev até conclusão no SHA completo atual.
- [x] 8.4 Liberar a entrega para teste com instruções `npm ci`, `npm run dev -- --host 0.0.0.0` e roteiro AC-01–12, URL local e limitações reais; registrar versão/SHA/PR/execução no relatório em `docs/releases/` e referência da issue, sem credenciais nem presumir aceite.

## 9. Revisão, produção e homologação posteriores

- [x] 9.1 Aguardar avaliação do titular e, para cada fix da aplicação após PR aberto, incrementar patch atual no pacote/lockfile/alvo, atualizar evidências/seleção e enviar ao mesmo PR. Verificar checks do novo SHA; alterações administrativas isoladas não incrementam a aplicação.
- [x] 9.2 Conferir merge realizado exclusivamente pelo titular e acompanhar Prod do commit final até terminar, sem merge/auto-merge pelo agente. Evidência: CI correto, tag final `v<versão>` no mesmo SHA, `version.json`, URL real `https://jcntck.github.io/#/time-tracker/calendar` e smoke efetivo; não mover tag ou criar commit em main.
- [ ] 9.3 Registrar separadamente teste físico desktop/celular, alternância Google/Drive, acessibilidade com leitor de tela, cotas/configuração gratuita e homologação explícita 1.6.x. Exigir resultado/fonte do titular, manter limitações abertas e não iniciar #20 por CI verde/issue fechada.
- [x] 9.4 Atualizar relatório/issue com versão, SHAs, PR, execuções, URL e resultados efetivos; conferir Status real e opções para revisão/conclusão quando houver acesso e reler após mutação. Distinguir ação do agente de leitura após ação externa; sem capacidade, registrar atualização pendente sem substituir campo por comentário.

## 10. Revisão de apresentação — 1.6.1

- [x] 10.1 Posicionar Quick Actions abaixo do calendário em desktop/mobile, mantendo disponibilidade e posição das demais seções. Verificar a ordem visual/DOM na navegação existente, ações funcionais e registros sem alteração por consulta.
- [x] 10.2 Conferir pacote/lockfile/alvo 1.6.1, OpenSpec, lint, tipos, testes/build pertinentes e navegador com um worker; registrar evidências locais e roteiro do patch. Entrega e acompanhamento de CI do head atual no mesmo PR #34 seguem o ciclo 8.3/8.4/9.1, com resultado final na descrição/checks do PR. Não presumir teste manual nem merge.

## Matriz de aceitação e verificação

Os IDs abaixo correspondem à issue #19. Resultados da implementação e revisão estão nos relatórios 1.6.0/1.6.1; a matriz preserva as verificações previstas, sem converter cenários sintéticos em testes físicos.

| Critério | Tarefas de implementação | Verificação objetiva e evidência |
| --- | --- | --- |
| AC-01 — painel desktop/mobile nas seções | 6.1, 6.2, 6.5 | Browser nas seis rotas, temas e tamanhos; sem painel global, overflow ou acesso sem identidade; capturas e 6.6. |
| AC-02 — execução, agora, próxima e tarefas | 3.1–3.3, 6.2 | Testes puros com agora controlado, empates, cancelamentos/fusos; browser do período independente da navegação; D2 documentado em 3.4. |
| AC-03 — tarefa atendida e repetição | 3.2, 4.2 | Casos espontâneo/aberto, meia-noite, duas séries, correção/exclusão e browser repetindo via calendário/favorita sem marcador artificial. |
| AC-04 — favoritas persistidas e ordenadas | 2.1, 2.2, 2.4, 6.2 | Roundtrip, no-op, abort, reload, 21 itens/movimento entre páginas, lista extensa, sync sequencial; comparar apontamentos antes/depois. |
| AC-05 — nome/categoria/conclusão | 2.3, 6.2 | Mesma referência/posição com dados atuais, Completed não executa, reativação/exclusão elegível e histórico íntegro. |
| AC-06 — início/fim diretos | 4.1, 6.4 | Serviço/browser com relógio controlado, sem formulário de horário, precisão atual, um aberto, erro temporal e fluxo padrão #18 preservado. |
| AC-07 — confirmação e cancelamento | 6.3, 5.3 | Duas etapas em desktop/mobile, Escape/cancelar cada uma, records/outbox iguais e nenhuma escrita Drive motivada pela troca. |
| AC-08 — timestamp comum/operação integral | 5.1, 7.1 | Checkout anterior = início seguinte = instante final com milissegundos; uma Operation com todas as mutações e um aberto; releitura durável. |
| AC-09 — falha sem parcial | 5.2, 5.3, 6.4 | Validação, CAS/duas abas e abort no segundo registro/outbox; comparar LocalState completo após reabrir, origem ativa e erro comunicado. |
| AC-10 — selecionar própria ativa | 4.1 | Seleção/duplo clique sem nova entrada, operação ou escrita, sem converter clique em finalizar. |
| AC-11 — existente ou cadastro mínimo | 4.2, 4.3, 5.4, 5.5 | Identidade reutilizada, zero/uma/várias candidatas, vínculo explícito, Daily Task/Time Block/Fixed/Flexible, modalidade imutável e falha/cancelamento sem cadastro parcial. |
| AC-12 — Drive indisponível/falha posterior | 2.4, 6.4, 7.1, 7.2 | Estado local íntegro após reload, fila integral, resposta perdida reconhecida, conflito preservado, mensagem/retry real; teste físico separado em 9.3. |

## Workflow follow-up

- Após pedido explícito de arquivamento e evidências pertinentes, sincronizar deltas preservando cenários, arquivar com `.openspec.yaml`, atualizar `archivedChanges` e relatório/issue; entregar fechamento em `dev` por PR documental, sem incremento, tag adicional ou republicação.
- Não alterar `docs/release.json` apenas para fechar a change. Sem resultados manuais efetivos, manter suas tarefas/limitações abertas; arquivamento administrativo não homologa nem libera analytics.

## Fechamento autorizado — 01/01/2027

O titular declarou “Homologado, pode finalizar” nesta conversa. A correção de revisão 1.6.1 foi aceita; 9.1 concluída com Dev [53016576881](https://github.com/jcntck/jcntck.github.io/actions/runs/53016576881) aprovado no head `12c0ef665ab17eff6b1bd6bf56fb5351fdc4b3b7`.

9.2: merge do PR #34 realizado pelo titular em `7343d67f2d350f6025a59e359f83bc48053bab30`; Prod [53128557430](https://github.com/jcntck/jcntck.github.io/actions/runs/53128557430) aprovado. Tag `v1.6.1`, pacote/lockfile, alvo e `https://jcntck.github.io/version.json` coerentes. Produção validou 341 Vitest, 17 Node e 99 browser (3 dispensas); smoke público real aprovou 8 (94 cenários privados dispensados), sem acesso aos dados do titular.

9.3 permanece aberta como limitação de evidência: homologação funcional explícita registrada, sem descrição individual de dispositivo físico desktop/celular, alternância Google/Drive, leitor de tela ou cotas/configuração gratuita. Nenhum desses resultados foi presumido. O titular autorizou o fechamento administrativo; o arquivo conserva **39/40 tarefas**, com uma ressalva, sem iniciar #20.

9.4: relatório e issue atualizados com versão, SHAs, PR, execuções, URL e decisão. Status nativo **Done** apenas verificado após ação externa, sem mutação pelo agente; o conector continua sem escrita nesse campo. Evidências públicas em [fechamento 1.6.1](../../../../docs/releases/1.6.1/closure-evidence.json). Specs sincronizadas e arquivamento documental autorizados, preservando limitações e sem incremento/publicação.
