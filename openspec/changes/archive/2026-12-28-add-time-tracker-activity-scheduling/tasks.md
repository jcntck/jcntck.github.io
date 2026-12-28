# Tasks — Activity Scheduling 1.3.0

Implementação autorizada pelo titular em 2026-12-28. As caixas marcadas têm implementação e evidências locais; revisão, merge e homologação permanecem pendentes quando não marcados. Fontes e matriz AC-01–AC-12 estão no [design](design.md). Reasoning recomendado para aplicar: **High (alto)**.

## 1. Conferir a entrega e preparar os contratos

- [x] 1.1 Confirmar pedido de aplicação, branch `dev`, alvo `1.3.0` e aceite anterior em `docs/releases/1.2.2.md`; verificar com `git status`, `git branch --show-current` e leitura das evidências, preservando arquivos locais alheios à change.
- [x] 1.2 Definir tipos do agregado `schedule`, snapshots, segmentos, exceções e chave `{scheduleId, ruleId, nominalDate}` conforme design; verificar fixtures tipadas de eventual, série dividida e exceção sem materializar ocorrências.
- [x] 1.3 Criar o port CivilTime e adapter com `@js-temporal/polyfill` fixado no lockfile, composto em `hub.ts`; verificar instalação em Node 22, typecheck e teste de arquitetura sem import de adapter no domínio/aplicação.
- [x] 1.4 Documentar contrato temporal e de identidade em `docs/time-tracker-scheduling-contract.md`, com link no índice `docs/README.md`; conferir exemplos de Daily Task sem duração, fuso persistido e instantes UTC contra as fixtures.

## 2. Projetar recorrências e intervalos

- [x] 2.1 Implementar validação civil dos campos por modalidade/padrão e adapter de fuso, inclusive desambiguação e diagnóstico de intervalo não positivo; testar datas inexistentes, anos-limite, início igual ao fim, fusos inválidos e DST de New York.
- [x] 2.2 Implementar eventual, diária e semanal com início/final inclusivos; verificar testes de seleção por dia ISO, início no meio da semana, regra sem final e ausência de geração anterior à vigência (AC-01–02).
- [x] 2.3 Implementar quinzenal ancorada na segunda-feira da semana inicial e mensal com dia original preservado; testar 30/12/2026, passagem de ano, meses curtos e fevereiro de 2027/2028 (AC-03–04).
- [x] 2.4 Implementar projeção por janela `[from, until)`, salto até período distante e limite de 366 datas por chamada; testar overnight, limites exatos, dois fusos e chamadas de leitura que não geram operações (AC-02/05/06).
- [x] 2.5 Implementar resolver de identidade e aplicação de exceções, incluindo remarcação de fora para dentro da janela e deduplicação; testar chave estável após mudança de dia/mês e consulta histórica de cancelamento (AC-09).
- [x] 2.6 Implementar diagnóstico de sobreposição somente de Time Blocks por interseção positiva; testar adjacência, overnight, exceção remarcada e Daily Task, documentando o período limitado da verificação (AC-10).

## 3. Versionar comandos e integrar persistência

- [x] 3.1 Implementar serviço de criação e edição com admissão de atividade Active, herança de características e baseline de documento/registros; testar múltiplos planejamentos independentes, tentativa de trocar atividade/modalidade, no-op e rejeição sem outbox (AC-01/07).
- [x] 3.2 Implementar três escopos com corte explícito, snapshots imutáveis, segmentos anteriores preservados e novas configurações; verificar testes de cortes sucessivos, regra mensal/quinzenal revisada, escopo total após divisão e apontamentos reais byte a byte inalterados (AC-08).
- [x] 3.3 Implementar remarcação, cancelamento individual, encerramento de série e preservação de exceções/referências atingidas, com datas reservadas; verificar que não há substituto duplicado, restauração por cópia antiga nem alteração ao cancelar a confirmação (AC-08–09).
- [x] 3.4 Registrar codec/validação de `schedule` e referência de ocorrência em fixtures de `time-entry`, mantendo `schemaVersion: 1`; verificar round-trip legado e atual, extras, formato desconhecido bloqueado e identidade referenciável após edição.
- [x] 3.5 Aplicar validações estruturais e temporais em todos os caminhos de commit, recepção, mescla e resolução usando a mesma composição de dependências; testar regra/segmento/referência inválidos sem gravação ou publicação parcial.
- [x] 3.6 Exercitar transação real no IndexedDB com snapshots e outbox, falha local e baseline que mudou somente por metadados versus alteração real; verificar atomicidade, rascunho recuperável na mesma conta, refresh e regressão do fix 1.2.2.
- [x] 3.7 Exercitar adapters de teste de Drive e conflito: séries independentes mesclam, divergência da mesma série bloqueia, cópia antiga não elimina cancelamento e resolução conserva recuperação; verificar reenvio após resposta perdida sem duplicação.
- [x] 3.8 Atualizar `docs/time-tracker-storage-contract.md` com formato, compatibilidade de clientes e comportamento de conflito; conferir exemplos com testes de codec/transação e medir crescimento por edição, preservando o limite de 4 MiB com erro recuperável sem truncamento.

## 4. Conectar proteções de atividades

- [x] 4.1 Calcular resumo real de dependências no snapshot do comando cadastral e ligar a edição de Fixed/Flexible à política existente; testar bloqueios com planejamento histórico, cancelado e eventual, inclusive por comando direto (AC-11).
- [x] 4.2 Implementar detecção de compromissos individuais não resolvidos em todos os registros finitos, inclusive fora da janela; testar eventual, remarcação futura, bloco em andamento, Daily Task do dia, cancelamento e recorrência só virtual (AC-11).
- [x] 4.3 Integrar projeção a `completedAt` e `completionPeriods`; testar dois ciclos de conclusão/reativação, ausência de backfill, preservação do bloco anterior, âncora e cancelamentos sem reabertura (AC-11).
- [x] 4.4 Verificar integridade cadastral também na reconciliação: exclusão versus planejamento novo, conclusão versus compromisso e alteração de flexibilidade versus primeira regra; comprovar que a união inválida preserva cópias e bloqueia publicação.
- [x] 4.5 Atualizar o contrato documentado de conclusão/exclusão/flexibilidade com dependências reais e sem alteração dos apontamentos; conferir exemplos contra os testes de atividades e planejamento.

## 5. Entregar gerenciamento de planejamentos

- [x] 5.1 Acrescentar submenu e rota privada `/#/time-tracker/schedules`, mantendo raiz em Atividades e controlador ativo; testar acesso direto, refresh, restauração de sessão e logout sem conteúdo privado indevido.
- [x] 5.2 Implementar listas Configurações e séries / Ocorrências, janela semanal e seleção limitada, filtros, histórico e paginação de 20; verificar 21 resultados, retorno à primeira página e série sem ocorrência na janela (AC-12).
- [x] 5.3 Implementar formulário por padrão/modalidade, resumo/previa de próximas ocorrências, fuso explícito, horários em minutos e indicação de dia seguinte; testar pelo menos um Time Block e uma Daily Task com validações e características herdadas (AC-01–07).
- [x] 5.4 Implementar consulta/edição com três escopos, revisão antes/depois, exceções preservadas e cancelamentos contextuais; testar que cancelar não escreve e que sobreposição alerta sem bloquear (AC-08–10).
- [x] 5.5 Integrar estados locais/remotos, base ausente, bloqueio por conflito/incompatibilidade, descrições legíveis da resolução e limpeza por identidade; testar falha de Drive após commit, revisão obsoleta e troca de conta durante operação.
- [x] 5.6 Verificar teclado, labels, mensagens/foco e celular nos temas claro/escuro; executar testes de componentes e Playwright com ausência de overflow horizontal e formulário acessível (AC-12).
- [x] 5.7 Documentar uso e roteiro em `docs/`, indexado por `docs/README.md`, e atualizar mensagens do módulo que anunciam planejamento como futuro; conferir que instruções apontam para a rota e controles implementados.

## 6. Verificar a integração e preparar entrega

- [x] 6.1 Completar Playwright desktop/celular com IndexedDB real: criar categoria/atividade/planejamento, alterar escopos, cancelar, recarregar sem Drive, reconectar e ler num segundo contexto sequencial; registrar AC-01–12 cobertos por jornada versus contrato, sem afirmar integração real de #18/#20.
- [x] 6.2 Atualizar `package.json`, campos de versão correspondentes do lockfile e `.release.json` somente para esta change 1.3.0 em dev; verificar `npm run check:release`, sem tag antecipada nem alteração de `docs/release.json` para solicitar release documental.
- [x] 6.3 Executar `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:browser` e `openspec validate add-time-tracker-activity-scheduling --strict`; registrar resultados e regressões de Atividades, Conexão e Mangás.
- [x] 6.4 Preparar `docs/releases/1.3.0.md` com matriz AC, limitações, consumo observado do Drive e roteiro `npm run dev -- --host 127.0.0.1`; verificar versão esperada, rota, escopos, refresh e comparação entre dispositivos sem credenciais registradas.
- [x] 6.5 Abrir imediatamente PR `dev` → `main` após verificações, informar instruções locais e atualizar a issue #16 para implementação entregue/em revisão; verificar URL do PR e execução dos checks, sem fechar a feature antes da homologação.
- [x] 6.6 Acompanhar revisão; para cada fix da aplicação relatado após entrega, incrementar patch em pacote/lockfile/alvo e atualizar evidências no mesmo PR, repetir verificações pertinentes e conferir versão coerente antes do novo commit.
- [x] 6.7 Acompanhar o merge exclusivo do titular e a execução Prod; verificar pacote, alvo final, `version.json`, tag imutável `v<versão-final>`, SHA, URL e execução do Pages, sem merge/auto-merge ou commit de incremento na main pelo agente.
- [x] 6.8 Registrar testes reais do titular e homologação explícita ou pendências na issue e relatório; verificar que o aceite da #16 antecede iniciar implementação de #17, sem equiparar mocks a login/Drive reais.

## Workflow follow-up

- Após entrega e homologação, sincronizar specs e arquivar esta change pelo fluxo próprio, quando solicitado; verificar o resultado em dev e entregar o fechamento por PR para main.
- Atualizar status final da issue somente conforme resultado efetivo; preservar histórico de evidências, sem mover tags nem publicar aplicação por mudança isolada de planejamento.

## Acompanhamento da entrega

PR #28 integrado pelo titular no commit `c8eef02589a3795a46ad6e103e39db70c89e2ae5`, após CI Dev 52400995611 aprovado. O vínculo `Closes #16`, solicitado pelo titular, fechou a issue no merge. O pedido posterior é aguardar o CI de produção e arquivar a tarefa. A execução Prod 52402063628 terminou com sucesso. Tag v1.3.0 e version.json publicados foram conferidos no mesmo SHA do merge; a issue está closed/completed e o status nativo é Done. O pedido de arquivamento autoriza o fechamento administrativo após CI; a ausência de comprovação manual detalhada de Google/Drive permanece registrada em docs/releases/1.3.0.md, sem declarar testes não realizados ou iniciar a #17. Não houve pedido de fix da aplicação nesse ciclo; associação da issue foi alteração de metadados.
