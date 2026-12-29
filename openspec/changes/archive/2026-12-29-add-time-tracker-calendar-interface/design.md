# Design — Calendar Interface 1.4.1

## Context

Motivação, fontes e limites de autorização estão na [proposal](proposal.md). Inspeção feita no head `446f263337a3b211bb7c0dd84ce24ecf5920ed1f`, aplicação 1.3.0. O diff do PR #29 é documental: arquivamento da #16, specs sincronizadas, governança e template. Não contém implementação da 1.4.0.

| Área inspecionada | Comportamento observado e consequência para esta change |
| --- | --- |
| `src/modules/time-tracker/TimeTrackerPage.tsx` | Ativa/desativa controller, observa snapshot e oferece quatro subrotas. Index e fallback apontam para Atividades. Acrescentar Calendário sem duplicar ativação. |
| `src/app/App.tsx` e `src/app/time-tracker.test.tsx` | Retorno de login normaliza raiz do Time Tracker para `/activities`; a nova entrada precisa ser coerente também nesse caminho, sem alterar destino explícito. |
| `ScheduleManager.tsx` | Contém estado de formulário, montagem de comando, prévia de 31 dias, escopo/corte, baseline e confirmação. O formulário é interno, não há componente reutilizável pronto. Extraí-lo preservando a área de séries, filtros, histórico e paginação de 20. |
| `domain/scheduling.ts` | `projectSchedule` faz expansão finita de até 366 dias, considera interseção, remarcações externas e conclusão; `Occurrence.ref/key` é identidade estável; `overlapKeys` detecta conflitos positivos. Calendário não implementa recorrência própria. |
| `application/scheduling.ts` | `prepare` calcula candidato sem persistir; `execute` relê estado, compara documentId/registros ou revisão e passa por commit integral. Reutilizar ambos; nenhum commit em eventos de ponteiro. |
| `domain/civil-time.ts`, `adapters/civil-time.ts` | Port civil já isola Temporal; resolve horário com `compatible`, marca ajuste, mas não expõe hora/offset num instante nem transições. Acrescentar somente operações temporais de apresentação necessárias e testáveis no adapter; não importar Temporal no domínio/aplicação. |
| `application/controller.ts`, IndexedDB/Drive e specs storage | Base/catálogo por identidade, pendência, falha, conflito e confirmação já existem. Calendário lê a mesma base; não cria armazenamento paralelo nem novo consentimento. |
| `src/app/styles.css`, `architecture.test.ts`, `tests/browser/time-tracker-*.spec.ts` | Tokens claro/escuro, shell móvel em 640px, teste de fronteiras arquiteturais e fixtures privadas com IndexedDB real/transportes controlados. Reutilizar essas bases; fixture não comprova Google/Drive real. |

As specs `time-tracker`, `time-tracker-scheduling`, `time-tracker-activities` e `time-tracker-storage` foram confrontadas com as fontes de produto. O único conflito explícito é a apresentação ainda vedar controles de calendário indisponíveis e a entrada atual ser Atividades: o delta de `time-tracker` atualiza a disponibilidade e registra a nova entrada. Contratos de Scheduling/storage não mudam; seus requisitos continuam obrigatórios.

## Goals / Non-Goals

**Goals:** camada visual de consulta e interação sobre o motor existente; uma única montagem/revisão de comandos; layout original, formas textuais equivalentes e casos temporais inequívocos. Renderização pura separada das operações confirmadas.

**Non-Goals:** mudar formatos persistidos, criar motor de recorrência ou sincronização, tratar previsão como execução. Não fornecer estrutura genérica para toda feature futura. A integração factual de preenchimento/execução será decidida na #18.

## Decisions

### D1 — Componentes React próprios e escopo limitado

Usar CSS Grid e componentes locais `CalendarPage`, `CalendarToolbar`, `DailyTasks`, `TimeGrid`, `CalendarOccurrence` e formulário compartilhado `ScheduleEditor` (nomes indicativos). Pointer Events apenas para mouse/ponteiro preciso; sem dependência nova. É viável para duas visões e evita adaptar modelos proprietários de evento, materialização ou módulos premium às identidades da #16. Alternativas consideradas: biblioteca completa de calendário, com maior bundle e adaptação de timezone/acessibilidade, ou somente tabela de agenda, que não atende os gestos aprovados. Não adotar biblioteca nesta proposta; eventual mudança material precisa de revisão do plano.

Estado em memória por conta: `selectedDate`, janela derivada, layout, detalhe e proposta/rascunho. React keys por identidade desmontam tudo na troca de conta. Período, rolagem e gesto não entram em IndexedDB/Drive. Usar `useSyncExternalStore` do controller existente, sem outro controller ou `activate()` na subpágina.

Fluxo proposto:

```mermaid
flowchart LR
    R[Registros locais] --> P[Projeção existente por janela]
    P --> V[Modelo visual e grade]
    V --> I[Proposta em memória]
    I --> F[Formulário compartilhado]
    F --> Q[Prévia e escopo]
    Q --> C[Confirmação explícita]
    C --> S[SchedulingService execute]
    S --> L[Commit local e outbox existentes]
```

### D2 — Navegação, composição e layout

Adicionar `/#/time-tracker/calendar` como primeiro submenu e destino da raiz/fallback do módulo e retorno pós-login da raiz. Destinos explícitos `/schedules`, `/activities`, `/categories`, `/sync` não mudam. Atualizar a descrição de Sincronização que ainda anuncia calendário futuro. Não criar controles #18–20.

Desktop com largura útil do calendário de pelo menos 840px: largura total disponível no shell, sem teto fixo; cabeçalho e ação de criação, cartões de agora/próxima/Drive acima de anterior, Hoje, próximo e seletor de data; sete colunas e régua horária. Larguras menores usam dia com seletor de sete dias e controles anterior/próximo dia; botões próprios avançam/retrocedem a semana do seletor mantendo o dia da semana escolhido. Usar container query para acomodar a sidebar; o shell continua com seu breakpoint próprio. Redimensionamento preserva `selectedDate`, cancela gesto ativo e não grava.

Daily Tasks ficam entre cabeçalhos e grade, por dia; botões com nomes completos e acesso ao editor. A grade tem 24 faixas horárias civis, linhas secundárias a cada 15 minutos e altura inicial proposta de 64px por hora (1536px roláveis), com cabeçalhos/régua fixos dentro do contêiner. Rolagem vertical interna limitada pela viewport; página sem overflow horizontal. Blocos curtos têm nome completo acessível, detalhes e alternativa em Planejamentos, sem inflar sua duração visual. Sobreposição intensa ganha faixas determinísticas e acesso por teclado aos detalhes e consulta alternativa em Planejamentos; nenhum bloco fica escondido atrás de outro.

Na montagem e em Hoje, posicionar perto de `max(00:00, hora atual − 60 minutos)`. Navegação conserva a posição vertical; relógio, sync e re-render não roubam a rolagem. Não aplicar movimento suave quando o usuário prefere movimento reduzido. Seletores, botões e ações móveis têm alvo de ao menos 44×44px.

### D3 — Consulta, agrupamento civil e próxima previsão

Uma projeção de apresentação pura recebe registros, janela, zona exibida e relógio injetável. Usa `scheduleRows`, `projectSchedule` e `overlapKeys`; não reproduz `matches`, quinzenal, mensal, exceções ou regras de conclusão. Cache em memória por identidade, registros e janela; relógio não reexpande toda a grade a cada render. Nada é salvo pela consulta.

Zona de exibição continua sendo a IANA do dispositivo internamente; o cabeçalho não exibe esse identificador. Nomes apresentados são legíveis, com “Horário de Brasília” para São Paulo; datas/horas usam pt-BR sem converter datas civis em outro dia. Time Blocks são convertidos dos instantes UTC para ela. Detalhes e editor mostram zona/data/horários originais e a conversão quando diferente; mudança da zona do dispositivo recalcula visualização e descarta gesto, sem regravar regras. Preservar essa escolha explícita evita apresentar como iguais horários de zonas diferentes.

Daily Task usa `Occurrence.date` e `zone`, sem conversão para meia-noite da zona de exibição. Para reunir as tarefas dos dias visíveis, consultar por planejamento os limites das datas visíveis resolvidos na zona da regra/exceção e filtrar por data nominal vigente; considerar também zonas de exceções. Deduplicar por `Occurrence.key`. Esse agrupamento de apresentação evita que o filtro de interseção UTC da API omita tarefas ou as repita em dias vizinhos ao abrir em outro fuso. Ocorrência com `issue` fica em lista de atenção do dia, com acesso ao editor, sem bloco falso.

Próxima atividade significa próximo **Time Block com início > agora**, não uma execução em andamento. Consulta independente da semana aberta: buscar por janelas consecutivas de até 31 dias, até 366 dias civis a partir de Hoje, interrompendo na primeira janela com candidato válido; selecionar menor início e desempatar por `key`. Excluir cancelados/inválidos, sem supor execução das Daily Tasks. Exibir fuso, data e o limite de busca; se vazio, dizer “Nenhum bloco previsto nos próximos 366 dias”. A janela não afirma ausência definitiva em séries distantes. Cache por registros, zona e validade do candidato; recalcular ao ultrapassar seu início, mudar dia/visibilidade ou registros, sem polling remoto. Tarefas do dia ficam listadas separadamente.

Relógio local avança uma vez por minuto enquanto visível, com atualização imediata ao retornar à aba. Isso atualiza Hoje, hora e linha somente na coluna do dia atual; não cria gravação, execução ou rolagem. Limpar timers ao desmontar/trocar identidade.

### D4 — Posição, meia-noite, fuso e conflitos

Para cada dia visível, intersectar intervalo absoluto `[start,end)` com seus limites na zona exibida. Em dia ordinário, `top = minutoCivilInicial / 1440 × altura` e altura proporcional à diferença civil; um bloco termina em 24:00 na coluna anterior e continua na seguinte. Cada fragmento retém a mesma `ref`; chave de render agrega dia/fragmento. Etiquetas “continua do dia anterior”/“continua no dia seguinte” e detalhes com intervalo completo. Apenas bordas reais, não cortes visuais, recebem resize.

Agrupar sobreposições por interseção absoluta positiva, ordenar por início/fim/key e alocar a primeira faixa livre; largura usa o máximo de faixas simultâneas do grupo. Adjacentes podem usar a mesma faixa. Aviso textual/ícone além da cor; reusar `overlapKeys` também na revisão. Não ocultar conteúdo necessário ao clique; preservar nome completo, foco e acesso aos detalhes mesmo quando a faixa ficar estreita, com consulta alternativa em Planejamentos.

Em DST, a grade permanece civil de 00:00–24:00. O adapter temporal fornece offset e pontos de transição da janela; segmentar visualmente em transições além da meia-noite. Horas inexistentes recebem hachura/descrição; horas repetidas recebem duas subfaixas identificadas por offset. Um intervalo que cruza repetição pode ter fragmentos em ambas, ligados pela mesma identidade; altura de cada fragmento usa seu trecho civil monotônico, sem inferir duração por pixels. Detalhes mostram instantes e offsets inequívocos, duração absoluta e aviso de ajuste da #16. Não habilitar criação/movimento/resize na coluna com transição: oferecer formulário, que segue a resolução aprovada em Scheduling. Assim a interação não inventa uma segunda política para horários ambíguos. Casos mínimos: New York 14/03/2027 e 07/11/2027, intervalo atravessando a repetição e regra inválida após resolução.

### D5 — Formulário único, escopos e concorrência

Extrair de `ScheduleManager` os campos, construção de comando, baseline, revisão e confirmação para `ScheduleEditor`/hook compartilhado. Manter histórico e consultas da página atual. Entrada aceita create/edit/cancel, `Occurrence.ref`, dados originais e proposta opcional. Modalidade vem da atividade; criação por seleção horária filtra Time Block Active, Adicionar tarefa filtra Daily Task Active e Novo planejamento permite ambas. Sem elegíveis, orientar Atividades. Precisão dos inputs é de minuto. O fuso de referência é um select nativo de zonas reconhecidas pelo ambiente, com nomes legíveis e valores IANA exatos. Inclui UTC, Brasília e a zona/alias já persistida para não alterar dados históricos.

Abrir como diálogo acessível (`dialog` nativo com heading/labels ou equivalente já validado): foco inicial no heading/campo adequado, Tab contido enquanto modal, Escape fecha sem gravar, retorno ao acionador ou heading do dia se o bloco deixou de existir. Erros identificam campos e resumo recebe foco. Detalhes desktop têm Editar/Cancelar ocorrência. Celular abre editor diretamente, com resumo e ação de cancelamento; teclado usa Enter/Espaço no bloco para detalhes e botão Editar. O mesmo editor atende os dois caminhos.

O editor guarda baseline `{documentId, records}`, revisão e identidade. Chamar `prepare` na revisão; expor sobreposições e período verificado (mesma prévia de 31 dias da #16), ajustes civis, corte e exceções preservadas. O próprio formulário não mantém candidato persistido. Confirmar chama somente `execute`; dupla confirmação fica bloqueada enquanto grava. Salvo localmente e confirmado remotamente são estados diferentes. Sem diferença, nenhuma operação.

Para série, escopo inicia sem escolha: exigir somente esta, esta e futuras ou todas as planejadas aplicáveis; reutilizar semântica de corte/histórico da #16, inclusive nova âncora quinzenal ou mensal em edição de série. Eventual usa operação individual. Cancelamento iniciado no bloco é individual e exige confirmação contextual com data/atividade; encerramento de série continua em Planejamentos. Bloquear gravação em base ausente/inválida/conflito; erro local conserva rascunho na mesma conta e não apresenta sucesso. `execute` já detecta registros alterados: manter rascunho, invalidar revisão e exigir rebase/revisão explícitos antes de reenviar, sem repetir automaticamente. Alteração só de metadados não invalida baseline equivalente.

### D6 — Gestos como propostas descartáveis

Usar Pointer Events, coordenadas do contêiner com offset de scroll, captura de ponteiro e máquina de estados `idle → selecting/moving/resizing → proposal → editing`. Mouse primário inicia gesto após deslocamento de 6px; um clique não vira drag. Interromper por Escape, `pointercancel`, perda de captura, saída do período, mudança de layout/zona/identidade ou base incompatível; remover captura e prévia sem commit. Ao chegar ao limite visível, não navegar automaticamente; permitir rolagem vertical interna durante captura e recalcular coordenadas. Gestos não alcançam datas fora da semana visível.

Seleção é numa coluna/dia, incluindo sentido inverso: normalizar e encaixar bordas na grade de 15min, com mínimo de 15min. Clique em espaço vazio propõe 15min. Intervalo até 24:00 usa fim `00:00` e rótulo de dia seguinte. No formulário é possível ampliar para overnight. Nenhum gesto produz início=fim.

Movimento opera no intervalo completo, mesmo se começou num fragmento cortado: deslocar data de origem pelo delta de dias e início pela diferença do ponteiro. Encaixar **o novo início** em múltiplos de 15min na zona exibida e preservar duração absoluta; um intervalo original de 09:07–10:13 movido para 10:00 termina em 11:06, mostrado na revisão. Resize encaixa somente a borda manipulada em 15min e preserva a outra borda exata, evitando arredondar dados que o usuário não alterou. Converter proposta de volta à zona original para preencher o editor; regra nunca muda de fuso silenciosamente. Se o novo intervalo não puder ser expresso pela regra da #16 (zero, inversão, travessia superior ao dia seguinte ou efeito de transição), informar e orientar ajuste no formulário, sem aceitar gesto inválido.

Clique e double click usam o mesmo acionador estável: clique mostra detalhe não modal sem remover o bloco; `dblclick` cancela o detalhe e abre o editor uma única vez. Após drag, suprimir somente o clique sintético correspondente. Toque abre editor sem interceptar scroll e não registra gesto de desktop. Testar a sequência real de eventos para evitar duas aberturas. Gesto mostra prévia e intervalo anunciado; nada chama `execute` ao soltar o ponteiro.

### D7 — Acessibilidade, temas e estados

Grade visual é região nomeada com cabeçalhos e botões de ocorrências, sem declarar um padrão ARIA grid incompleto. A lista cronológica visível foi retirada por solicitação explícita do titular na revisão 1.4.1. Botões dos blocos/tarefas mantêm nomes completos, foco e acesso a detalhes/editor; Planejamentos conserva consulta alternativa. Ocorrências inválidas têm aviso contextual e ação de correção sem inventar bloco. Não criar 672 posições de Tab; teclado cria pelo botão Novo planejamento e campos de data/hora. Seletor semanal usa botões nomeados com data completa e `aria-pressed`; `aria-current=date` identifica Hoje.

Rótulo do bloco contém atividade, data/intervalo completo, estado e continuação; conflito e ajuste não dependem de hover/cor. Região de anúncios informa seleção, proposta, erro e resultado, sem anunciar o relógio a cada minuto. Aplicar tokens claro/escuro, contraste de texto/contorno, foco, reduced motion e zoom 200%. Estados: carregando base, base não inicializada com link Sincronização, período vazio com criar, ausência de atividades elegíveis, salvamento em andamento, erro local, pendência remota e conflito. Consulta continua disponível quando os registros são utilizáveis mas gravação está bloqueada. Logout limpa imediatamente componentes e propostas.

## Risks / Trade-offs

- [Grade própria exige tratamento de gestos e acesso] → restringir duas visões, usar formulários equivalentes, testar eventos reais no navegador; não prometer recursos de biblioteca completa.
- [Extração do editor quebra gerenciamento entregue] → preservar comandos/baseline, adicionar testes de integração cruzando os dois pontos de entrada e rodar regressões de séries/cadastros/storage/Mangás na implementação.
- [Daily Task em zonas distintas e DST criam agrupamentos enganosos] → políticas D3/D4 explícitas, adapter isolado, testes com instantes e identidades, detalhes textuais e bloqueio de gesto ambíguo.
- [Muitos blocos/longa busca de próxima atividade] → cache e consultas finitas sem persistência; medir 200 blocos numa semana e 1.000 regras sem data final com relógio controlado, instrumentando quantidade de projeções e responsividade. Busca incremental pode informar “Buscando próxima previsão” sem bloquear navegação.
- [Várias origens de re-render cancelam edição ou causam escrita] → baseline/identidade estáveis, fronteira única de confirmação e testes de registros/outbox/requests, distinguindo retomada de pendência preexistente.
- [Faixas estreitas, títulos extensos e zoom] → consulta alternativa em Planejamentos, layout diário por largura útil, foco e verificações visuais nos dois temas.
- [Publicação anterior confundida com homologação] → gate explícito antes de aplicar; relatório da #16 não substitui decisão do titular.
- [Status do Project inacessível] → registrar transições pendentes e conferir campo/opções/valor por nova leitura quando houver acesso; status nativo público não é prova do Project MyHub.

## Migration Plan

1. Este PR entrega apenas artefatos: aplicação/lockfile em 1.3.0, `.release.json` permanece selecionando a entrega arquivada da #16 e `docs/release.json` não muda. Sem tag documental própria ou deploy. Conferir diff completo, OpenSpec estrito, links, release e check documental; não instalar ou executar testes/build da aplicação neste planejamento.
2. Após pedido explícito para aplicar e homologação anterior registrada, implementar somente esta change em dev. Atualizar pacote/lockfile para 1.4.0, selecionar só esta change em `.release.json` e preparar `docs/releases/1.4.0.md` com matriz/roteiro. Não sincronizar deltas nas specs principais antes do fechamento.
3. Nenhuma migração de dados prevista: reutilizar schema vigente, validação e sincronização. Se surgir necessidade de formato novo, parar para refinar compatibilidade e plano; não incluir silenciosamente. Reversão visual preserva dados e usa release de correção em dev; não mover tag antiga nem criar commit na main.
4. Após checks locais da aplicação, abrir imediatamente PR dev → main compatível, vincular formalmente com `Closes #17` e confirmar o vínculo. Esse texto fechará a issue no merge pelo titular. Liberar teste local com Node 22, `npm ci`, `npm run dev -- --host 127.0.0.1` e rota `http://127.0.0.1:5173/#/time-tracker/calendar`; roteiro cobre os 12 critérios. Fixes solicitados nesse ciclo incrementam patch em pacote/lockfile/alvo no mesmo PR.
5. Acompanhar Dev no SHA completo atual até término; merge somente pelo titular. Prod existente valida commit final, gera tag imutável `v<versão>` e publica Pages no mesmo workflow; não altera pacote nem main. Conferir Prod, tag/SHA, `version.json` e URL real. Evidências de produção e homologação do titular ficam separadas; encerrar/arquivar só com autorização e gates do AGENTS.

## Owner gates and deferred review

Não há versão inicial ou decisão de escopo funcional faltante: 1.4.0 e AC-01–12 estão aprovados. D1–D7 são decisões técnicas/UX propostas para revisão deste plano, incluindo entrada padrão, largura útil de 840px, busca limitada de próxima previsão e tratamento de DST; não representam implementação nem homologação.

Antes de aplicar: obter pedido explícito de implementação e homologação funcional da 1.3.0 (ou localizar declaração explícita válida já existente). Não inferir esse aval do fechamento da #16. Antes de concluir homologação da 1.4.0: titular avalia layout/gestos, teclado/leitor de tela e uso real entre dispositivos, com evidências e limitações registradas. Ajustes cosméticos de espaçamento não alteram o contrato; alterações materiais das políticas exigem revisar este plano.

Status do Projeto MyHub permanece bloqueado por ferramenta/autenticação: conector sem operações Projects, sem `gh`/token/credential helper. A página pública consultada em 2026-12-28 mostrou status nativo `Backlog` e nenhum Project visível; isso não identifica o campo/opções do Project solicitado. Nenhuma mutação de Status foi feita. Quando disponível, identificar o item/campo/opções reais, transitar conforme andamento/revisão e reler. Só registrar conclusão da issue de produto depois da entrega e decisão aplicáveis, nunca pelo término deste planejamento.

Evidência de aplicação: o titular confirmou os testes em produção e a homologação da 1.3.0 nesta sessão (“Sim, tudo certo”, 2026-12-28), após solicitar aplicar a change. Os gates prévios foram satisfeitos; resultados da 1.4.0 permanecem no [relatório da entrega](../../../../docs/releases/1.4.0.md), sem antecipar seu aceite ou publicação.

## Revisão de apresentação 1.4.1

Decisão do titular: os sete ajustes estão aprovados no pedido de correção desta sessão. A largura total aplica-se a Time Tracker, Mangás e Conexão; cores semânticas reutilizam tokens existentes, com alvos de toque e quebra de linhas nos controles. Mangás já localiza datas civis e mantém esse contrato; horários de sincronização de Conexão/Time Tracker passam pelo mesmo formatador pt-BR. Sem reformulação visual ampla, dependências novas, alterações de schema ou avanço à #18. Verificações e limitações no relatório 1.4.1; nenhuma homologação do patch presumida.
