# Tasks — Time Analytics 1.7.0

Implementação 1.7.0 autorizada após planejamento. Pré-condições conferidas, implementação e verificações em andamento; merge, produção e homologação permanecem reservados ao titular. Referências: [design e matriz AC-01–AC-13](design.md), [analytics](specs/time-tracker-analytics/spec.md) e [integração privada](specs/time-tracker/spec.md). Cada caixa exige a evidência descrita; aprovação de artefatos não equivale a teste da aplicação ou homologação.

## 1. Pré-condições da futura implementação

- [x] 1.1 Conferir novo pedido explícito para aplicar, branch `dev`, estado local/remoto e escopo do PR; registrar versão alvo aprovada 1.7.0 e evidência da homologação 1.6.1, preservando trabalho alheio. Verificar por `git status`, `git branch --show-current`, issue e relatório anterior, sem presumir testes não informados.
- [x] 1.2 Identificar campo Status real, opções e capacidade de escrita, atualizando andamento com releitura quando disponível; conferir/corrigir Target Version estruturado para 1.7.0 conforme aprovação. Registrar limitações/pendências reais se indisponível, sem substituir campo por comentário ou escolher nova versão.
- [x] 1.3 Na aplicação autorizada, alinhar `package.json`, `package-lock.json.version` e `packages[""].version` a 1.7.0, selecionar exclusivamente `add-time-tracker-analytics` em `.release.json` preservando `archivedChanges`; verificar com `node scripts/check-release.mjs`. Não executar esta tarefa no PR de planejamento.

## 2. Períodos e fatos consolidados

- [x] 2.1 Implementar períodos civis e classificação passado/atual/futuro com `CivilTime`, âncora/fuso/relógio explícitos e limites 0002–9998; verificar unitários de segunda-feira, mês/ano/bissexto, transições de 23/25h, navegação/troca de fuso e entradas inválidas (AC-01/03).
- [x] 2.2 Compor indicadores reais a partir de finalizados vivos, reutilizando interseção/contagem/conjunto de dias; verificar fixtures 23h–01h, fim exato à meia-noite, mês/ano, aberto/excluído, dois apontamentos num dia e instante de consulta sem inferir fim (AC-03/04/08).
- [x] 2.3 Implementar amostra intersectante, média recortada, participação global e formatação factual sem arredondamento intermediário; verificar N=0/amostra1, média agrupada, total0/null, três terços, subsegundo, sinais/zero e duração >24h. Documentar fórmulas e exemplos em `docs/time-tracker-analytics-contract.md` e indexar em `docs/README.md` (AC-11).

## 3. Previsão, comparação e frequência

- [x] 3.1 Compor projeção limitada sobre vigências/exceções/períodos de conclusão, com janelas mensais por fuso e deduplicação por ocorrência; verificar unitários de remarcação externa, cancelada, já executada, sobreposição independente, ano bissexto e história anterior à edição, sem escrita (AC-06).
- [x] 3.2 Calcular previsão total/transcorrida, comparabilidade individual e bases dos agrupamentos, incluindo espontâneos e estado de previsão incompleta; verificar números 2h/30min/−10min e 7h/5h/4h/2h/+1h, ausência de previsão, somente previsão futura no período atual, todos cancelados e período futuro. Documentar base/avisos no contrato (AC-05/07/09).
- [x] 3.3 Derivar união de dias planejados para blocos e datas civis das Daily Tasks, preservando fusos de origem e não aplicabilidade; verificar múltiplas ocorrências/dia, fusos diferentes, passagem da meia-noite, canceladas e incompletas sem criar duração ou cumprimento. Documentar convenção no contrato (AC-10).

## 4. Agrupamentos e atualização da base

- [x] 4.1 Implementar categoria atual, micro por ID e família completa por origem (ancestrais/ramificações), com proteção a vínculos inválidos; verificar homônimo independente, A→B/C entre categorias e Completed com testes determinísticos, documentando a semântica de continuidade (AC-02/12).
- [x] 4.2 Recalcular métricas a partir de conjuntos de membros/IDs/dias e comparáveis antes de agregar, mantendo denominador global; verificar dias deduplicados, média ponderada, membros de modalidades/critério distintos e ausência de dupla soma da continuidade no macro (AC-02/04/09/11).
- [x] 4.3 Integrar leitura consistente do controller e invalidação por conteúdo/conta, sem novo ciclo sync por relatório; verificar em contrato com os comandos reais de correção/exclusão/categoria/critério/conclusão/reativação que valores mudam sem alterar fatos por consulta. Spies devem comprovar outbox/Repository/Drive sem escrita adicional e caches limpos em A→B/logout (AC-12/13).

## 5. Interface privada, responsiva e acessível

- [x] 5.1 Criar `ReportsPage`, submenu Relatórios e rota `/#/time-tracker/reports`, controles de recorte/âncora/fuso e navegação limitada; verificar testes de UI/rotas com sessão/restauração, limites, base indisponível e preservação de Calendar como entrada (AC-01/13).
- [x] 5.2 Apresentar resumo, barras com equivalente textual, data/hora da consulta e indicadores com amostra/base comparável; verificar UI dos números das fixtures, zero/não aplicável/incompleto, aberto excluído, ausência de cor de julgamento e atualização por minuto/retorno sem reexpandir a cada segundo (AC-07/08/09/11).
- [x] 5.3 Apresentar seleção macro/micro, detalhe e continuidade com categoria de cada membro, destaque Duration/Frequency e paginação de 20 após cálculo dos totais; verificar 21 itens, denominador global, retorno de foco/contexto, categoria externa na família e acesso aos demais indicadores. Atualizar contrato/roteiro com os controles efetivos (AC-02/10/13).
- [x] 5.4 Tratar loading/vazio/sem base/offline/pendência/conflito/incompatibilidade e temas; verificar UI a 320px e desktop, rótulos, teclado/toque, foco, feedback acessível e nenhum dado anterior após logout/troca. Incluir cenários equivalentes nas fixtures de browser (AC-13).

## 6. Verificações integradas da implementação

- [x] 6.1 Conferir matriz AC-01/03/04/08/11 com expectativas numéricas independentes, incluindo DST, interseção, média, arredondamento e valores vazios; registrar arquivos/comandos/resultados dos testes unitários existentes e novos, sem contar cenários planejados como executados.
- [x] 6.2 Conferir AC-05/06/07/09 com base histórica integrada (várias vigências, múltiplas séries, exceções/remarcações, conclusão/reativação), instantes fixos de passado/atual/futuro e avisos de previsão incompleta; registrar resultados de contrato incluindo ausência de escritas de consulta.
- [x] 6.3 Conferir AC-02/10/12 com comandos cadastrais/tracking existentes e navegação do relatório, origem ramificada, homônimos, transferência e alteração de critério; registrar resultados integrados e confirmar histórico preservado.
- [x] 6.4 Executar browser de relatório em desktop/mobile e claro/escuro, acesso direto/restauração, teclado, paginação, aberto/reload, conta A→B, offline e sync pendente/conflito; registrar resultado e capturas sintéticas. Conferir regressões em Calendar, Quick Actions, Catálogo, Conexão e Mangás, sem usar dados privados do titular (AC-13).
- [x] 6.5 Medir projeção de ano bissexto com 10.000 apontamentos não sobrepostos/100 séries em ambiente identificado; registrar tempo, responsividade, limites das chamadas, uso somente de memória e ausência de escritas. Ajustar índices/particionamento se houver bloqueio perceptível, sem acrescentar persistência ou serviços pagos.
- [x] 6.6 Executar checks obrigatórios da aplicação autorizada: instalação por lockfile, lint, tipos, testes, build, browser, OpenSpec estrito, release, links e diff; registrar contagens/retries/dispensas/avisos reais e confirmar seleção exclusiva da entrega. Executar na aplicação autorizada; não era exigida na entrega anterior de planejamento.

## 7. Entrega da aplicação para revisão

- [x] 7.1 Após checks locais, conferir PR `dev` → `main` compatível e abrir/atualizar imediatamente com diff completo; associar formalmente à #20 usando `Closes #20` como padrão, conferir vínculo e explicar que o merge do titular fecha a issue. Se houver exceção explícita por homologação, respeitá-la. Entregar instruções `npm ci` / `npm run dev` e roteiro em `docs/releases/1.7.0.md`, com versão, SHA, PR e pendências reais.
- [ ] 7.2 Acompanhar Dev até término no SHA completo atual, registrar execução/resultado no PR e relatório; atualizar Status real para revisão com releitura se disponível, ou registrar impedimento. CI pendente/reprovado não equivale a aprovado, e não autoriza merge.

## 8. Revisão do titular, produção e homologação

- [ ] 8.1 Aguardar avaliação; cada fix de aplicação solicitado no ciclo incrementa patch em pacote/duas versões do lockfile/alvo da change, no mesmo PR e em dev. Verificar os checks pertinentes no novo SHA, atualizar evidências/versão, sem iniciar outra feature ou aumentar versão por documentação isolada.
- [ ] 8.2 Conferir merge realizado exclusivamente pelo titular e acompanhar Prod no commit final: validação, artefato, tag `v<versão>` com mesmo SHA, deploy e verificação da URL real/`version.json`. Registrar execução e resultados efetivos, sem criar/mover tag ou supor publicação por CI verde.
- [ ] 8.3 Registrar avaliação explícita de compreensão dos indicadores, média/base comparável/continuidade e responsividade; discriminar testes físicos, leitor de tela, Google/Drive entre dispositivos e cotas/plano grátis. Solicitar evidências não informadas e registrar limitações, sem marcar homologação a partir de testes sintéticos.
- [ ] 8.4 Atualizar relatório e issue com versão final, SHA, PR, execuções, tag/URL, resultados e decisão explícita do titular; reler estado/status/vínculos e discriminar mudanças do agente das externas. Só concluir homologação/status de conclusão com evidência e capacidade real, preservando pendências.

## Workflow follow-up

- Após pedido explícito e verificações de fechamento, sincronizar deltas preservando requisitos/cenários, validar e arquivar com `.openspec.yaml`; atualizar `.release.json.archivedChanges` e links.
- Entregar fechamento administrativo em dev por PR para main, com evidências e ressalvas, sem incrementar aplicação, alterar `docs/release.json`, criar tag adicional ou republicar o site. Arquivamento não substitui homologação nem autoriza evolução pós-MVP.
