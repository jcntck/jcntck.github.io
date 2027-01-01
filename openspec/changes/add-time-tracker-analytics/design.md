# Design — Time Analytics 1.7.0

## Context

Motivação e fronteira desta entrega: [proposal.md](proposal.md). Contratos novos: [analytics](specs/time-tracker-analytics/spec.md); integração: [Time Tracker](specs/time-tracker/spec.md). As fontes de produto e a issue atribuem expressamente ao refinamento técnico a definição de média, arredondamento, fuso e vazio.

Inspeção da árvore `52703bc`, equivalente à main `91933a6` antes desta proposta:

| Área existente | Contrato aproveitado / cuidado |
| --- | --- |
| `domain/tracking.ts` | `intersection`, `timeEntries`, `closedPeriodFacts` já fornecem duração, contagem por check-in e conjunto de dias. Estender composição analítica para amostra da média, sem alterar esses contratos nem usar `endedAt ?? now`. |
| `domain/scheduling.ts` e `application/scheduling.ts` | `projectSchedule` usa o snapshot mais recente, com segmentos de vigência preservados, exceções, `reservedDates` e períodos de conclusão. Não selecionar arbitrariamente um snapshot por data de consulta nem reinterpretar o passado só com a última regra. Limite atual de projeção é 366 dias por chamada. |
| `domain/activities.ts` / `model.ts` | `categoryId` e `criterion` atuais reinterpretam histórico; `originActivityId` é imutável e validado contra ciclos. Completed conserva fatos e `completionPeriods`. |
| `application/controller.ts` / `ports.ts` | `getCatalog`, `subscribe` e `getSnapshot` expõem base validada e estado local/remoto; Repository e outbox continuam responsáveis por persistência. `getCatalog` copia registros a cada chamada: não usar identidade dessa cópia como única chave de memoização. |
| `domain/civil-time.ts` / `adapters/civil-time.ts` | Porta `CivilTime` e adapter Temporal existentes resolvem datas/fusos; domínio não importa adapter nem APIs físicas. |
| `TimeTrackerPage.tsx` / Calendar | Acrescentar submenu e rota `reports`; raiz continua Calendar. Não reutilizar `planned` filtrado por ocorrências executadas, nem `entryFragments`, que admite parciais abertas. Quick Actions continua na posição vigente das seções fora do calendário. |
| CI/release | Dev distingue diff documental; Prod cria tag e publica no mesmo workflow. `.release.json` seleciona a change de Quick Actions já arquivada e permanece assim neste PR. |

Dependências #13/#15/#16/#18 encerradas e respectivas specs/código presentes. A homologação explícita da etapa imediatamente anterior e a publicação 1.6.1 estão documentadas em [1.6.1](../../../docs/releases/1.6.1.md); ressalvas de testes físicos/privados/cotas continuam abertas como evidências, sem se tornarem bloqueios técnicos fictícios ou resultados aprovados.

## Goals / Non-Goals

**Goals:** projeção pura determinística sobre uma base consistente por conta; numeradores, denominadores e datas verificáveis; consulta anual limitada; UI que explique bases diferentes sem exigir conhecimento do modelo físico.

**Non-Goals:** modificar fatos para produzir indicadores, armazenar analytics, migrar schema, acrescentar dependências de gráficos, reabrir decisões funcionais aprovadas ou implementar neste PR. O escopo funcional excluído está na proposta.

## Decisions

### D1 — Projeção pura e integração de leitura

Criar `domain/analytics.ts` para tipos e funções puras de período, conjuntos, indicadores e agrupamentos, com `CivilTime` injetado; separar apresentação/formatação e `ReportsPage.tsx`/CSS. Se o volume justificar dividir arquivos por responsabilidade durante aplicação, manter o mesmo contrato.

Entrada conceitual: registros de uma base validada + recorte/data âncora + fuso IANA + instante UTC de consulta. Saída: limites, estado passado/atual/futuro, métricas por atividade/categoria, família explícita, amostras, bases comparáveis e avisos de previsão incompleta. Nenhuma porta de escrita é recebida pelo projetor.

React consome controller existente, sem ativar outro ciclo de sincronização por navegação. Guardar snapshot de registros estável por equivalência de documento/conteúdo; separar memoização da previsão e fatos das mudanças do relógio/metadata. Atualizar o instante de consulta por minuto enquanto visível e ao retornar/acionar Atual; exibir “Consultado às …”. Não reexpandir séries por segundo. Mudanças reais de dados invalidam a projeção; logout/troca limpam caches e seleções, inclusive resultados tardios. Cache somente em memória, limitado à consulta atual/conta, nunca dados de outra identidade.

Alternativas: relatório persistido exigiria invalidação e escritas redundantes; chamada Drive por filtro não aproveita local-first. A composição de leitura evita ambas e permite spies comprovar ausência de mutações.

### D2 — Calendário civil, fuso e períodos

Data âncora inicial é Hoje no fuso do dispositivo, capturado ao abrir a página; fuso visível e alterável por controle explícito validado por `CivilTime.zone`. Não acompanhar mudanças do fuso do sistema silenciosamente durante a consulta, nem gravar preferência. A seleção em memória é reiniciada ao trocar identidade.

Dia começa no início civil dessa data; semana na segunda-feira que a contém; mês no dia 1; ano em 1 de janeiro. `s` é o início UTC e `e` o início do próximo período civil, intervalo `[s,e)`. Anterior/próximo deslocam limites de um período inteiro; mudar tipo conserva a data âncora; Atual usa o relógio injetado. Usar calendário ISO, somas civis e conversão da porta existente, sem adicionar 86.400.000ms por dia. Limitar seleção a anos 0002–9998 para permitir vizinhos/bordas no domínio existente; desabilitar navegação além desses limites, com validação de entrada.

Passado: `e <= t`; atual: `s <= t < e`; futuro: `t < s`. `c = max(s, min(t,e))` é o corte transcorrido. Períodos futuros permitem somente consultar previsão total existente; mostram zero real e diferença não aplicável, sem projetar execução. Mudança explícita de fuso preserva a data âncora civil e recalcula limites e dias reais.

Daily Task preserva `occurrence.date` no seu fuso de origem: filtrar pelo intervalo de datas civis do recorte, sem fabricar meia-noite UTC nem deslocar a tarefa de data. Mostrar essa convenção junto a dias planejados; blocos e dias reais usam o fuso de consulta. Para obter tarefas de todas as zonas, projetar cada planejamento nas janelas civis de suas zonas vigentes/exceções e filtrar por data, deduplicando `Occurrence.key`, como o contrato do Calendar; não importar o componente visual.

Alternativa: converter tarefas em duração de 24h alteraria sua natureza; usar o fuso de cada execução como agrupamento criaria totais macro sem um recorte comum. O fuso explícito da consulta mantém os fatos comparáveis e as tarefas civis intactas.

### D3 — Fatos, contagens, média e arredondamento

Para conjunto de atividades `G`, considerar somente apontamentos vivos finalizados dessas atividades, uma vez por ID. `d(x,W) = max(0, min(x.fim,e) − max(x.início,s))` em milissegundos. Em período atual, o real considera apenas o trecho até `c`; sob o relógio válido os finalizados não têm término futuro. Se o relógio recuar, recortar também em `c`, sinalizar a inconsistência e não modificar fatos. No futuro, o real é zero.

| Indicador | Definição e ausência |
| --- | --- |
| Real `R(G)` | Soma de interseções no recorte de execução `[s,c)`; passado equivale a `[s,e)`. Abertos e tombstones fora de todos os conjuntos. |
| Apontamentos iniciados `N(G)` | IDs finalizados com `s <= startedAt < c`. Não contar continuação que começou antes. |
| Dias realizados `D(G)` | União de datas no fuso da consulta com duração positiva, dividindo somente para cálculo. Não somar cardinalidades filhas. |
| Amostra `S(G)` | União de IDs finalizados com interseção positiva, inclusive quem começou antes de `s`. |
| Média | `R(G) / |S(G)|`; sem amostra, `null`/“Não aplicável”. Rótulo “Média do tempo no período por apontamento” e “Amostra: n apontamentos com tempo no período”. Nunca `R/N` se os conjuntos diferirem. |
| Participação | `100 × R(G) / R(todas)`; denominador do período inteiro preservado em drill-down e paginação. Total zero → `null`/“Não aplicável”. |

Exemplo determinístico: finalizado 10/01 23h–11/01 01h em UTC → dia 11 tem `R=1h`, `N=0`, `|S|=1`, média 1h e um dia realizado. Nos dois dias, `R=2h`, `N=1`, média 2h e dois dias. A média é do trecho no recorte, não da duração integral de registros iniciados nele; explicar essa escolha evita misturar amostras (BR-093/AC-11). Média de agrupamento é recalculada, nunca média simples das médias.

Cálculos mantêm milissegundos e razões sem arredondamento intermediário. Durações em h/min/s sem módulo de 24h, arredondadas ao segundo mais próximo (`0,5s` sobe por magnitude); valor positivo menor que 1s mostra “<1s”. Diferença usa sinal factual +/−, sem sinal quando a magnitude arredondar para zero; conservar valor exato acessível. Percentual em pt-BR com uma casa decimal, sem corrigir artificialmente soma arredondada. Zero percentual de total positivo é `0,0%`; não aplicável é texto, nunca `NaN`, infinito ou 0 inventado. Alternativas de média baseada só no check-in ou duração integral foram descartadas porque não descrevem o tempo contabilizado no recorte.

### D4 — Previsão vigente, comparação e dados incompletos

Consultar `projectSchedule` no estado vigente: último snapshot com segmentos históricos, exceções, períodos de conclusão e referências preservadas. Não usar “snapshot conhecido na época” nem comparar apenas a ocorrência vinculada ao apontamento. Deduplicar por `Occurrence.key`, respeitar exceções remarcadas vindas de fora da janela e excluir `cancelled`; não filtrar ocorrências já executadas. Somar planejamentos independentes mesmo quando se sobrepõem (tempo planejado pode exceder horas civis; informar sobreposição, sem limite artificial).

Para Time Block positivo `o`, `Ptotal(a) = Σ d(o,[s,e))`; `Ptrans(a) = Σ d(o,[s,c))`. No passado são iguais; no atual mostrar ambos. Atividade é comparável se possui `Ptotal>0` e previsão íntegra; isso inclui uma atividade cuja única previsão no recorte ainda é futura e tem `Ptrans=0`. Toda execução real dessa atividade, espontânea ou vinculada, entra no real comparável. Sem duração prevista positiva no recorte, diferença é não aplicável; todas as ocorrências canceladas equivalem a ausência de previsão vigente, sem apagar fatos.

`Δ(a) = R(a) − Pusada(a)`, com `Pusada=Ptrans` no atual e `Ptotal` no passado. Futuro não tem comparação. Para `C(G)`, atividades comparáveis do grupo: `Rcomparável=Σ R(a)` em C, `Pusada=Σ Pusada(a)` em C, `Δ(G)=Σ Δ(a)` em C. Exibir também `RsemPrevisão`, número de comparáveis e base usada; se C vazio, diferença não aplicável. Não permitir que previsão de um membro torne outro comparável.

Exemplo passado A: real 5h, previsão 4h; B: real 2h, sem previsão → total 7h, base real comparável 5h, previsão 4h, real sem previsão 2h, diferença +1h. Essa base acompanha categoria, continuidade e resumo global.

Ocorrência com `issue` por conversão sem intervalo positivo ou impossibilidade de reconstrução não vira previsão zero. Resultado indica previsão incompleta, preserva real e subtotais válidos identificados, suprime diferença da atividade e diferença integral do agrupamento afetado. Separar “real sem previsão” de “real com previsão indeterminada” nesses casos. Documento incompatível/sem base bloqueia totais; conflito com base local válida permite leitura rotulada “cópia local não reconciliada”. Não fazer resolução ou migração analítica.

Alternativas de tratar ausência como zero, subtrair previsão futura ou utilizar só real vinculado violariam BR-050–053 e BR-089–091.

### D5 — Dias planejados e continuidade

Dias planejados: união das datas com interseção positiva dos Time Blocks no fuso de consulta e das datas civis das Daily Tasks (D2), por atividade/grupo. Mostrar total de dias planejados do período completo, sem percentual de cumprimento nem série de metas. Sem ocorrência válida aplicável → não aplicável; se houver previsão incompleta, identificar subtotal de dias conhecido. Critério Frequency só muda destaque; Duration também permite consultar dias, média, contagem e previsão aplicável. Grupo com critérios diferentes usa resumo neutro, sem herdar critério do ancestral.

Categorias usam `categoryId` atual, inclusive em consultas passadas (BR-058). Continuidade é uma consulta alternativa da família conectada pela origem explícita: subir ao ancestral e percorrer descendentes/ramificações com Set de IDs; validar proteção contra ciclos ou referências quebradas sem agrupar por nome. A infraestrutura já rejeita esses dados: falha descoberta no relatório produz estado indisponível, sem inventar membro. Nome/estado/categoria atuais de cada membro visíveis; familiares podem estar em categorias diferentes. Abrir continuidade a partir de qualquer membro apresenta a mesma família completa dentro do período, mesmo após selecionar uma categoria, avisando que inclui outras categorias. O subtotal é detalhe alternativo, nunca outra linha somada ao macro. Troca de categoria, critério, correção/exclusão e conclusão/reativação invalidam os dados derivados sem escrita no relatório.

Alternativas: agrupar nomes confundiria homônimos; somente ancestral direto perderia ramificações; herdar a categoria do ancestral alteraria BR-058.

### D6 — Apresentação e acessibilidade

Layout original integrado aos tokens do hub:

1. Cabeçalho “Relatórios”, seletor Dia/Semana/Mês/Ano, âncora de período, anterior/Atual/próximo e fuso explícito; data/hora da consulta e estado da base junto ao resumo.
2. Resumo factual: tempo finalizado, apontamentos iniciados, dias realizados e expansão para média/amostra, previsão total/transcorrida, base comparável e diferença. Mensagem sobre aberto excluído e atalho para execução existente quando houver.
3. “Distribuição por categoria”: barras horizontais proporcionais ao total contabilizado, com nome, valor e percentual textual; barra decorativa oculta ao leitor de tela quando duplica texto. Categoria seleciona micro sem alterar denominador global. Sem dados, texto vazio; sem previsão, texto não aplicável.
4. “Atividades”: tabela desktop e disposição empilhada mobile com semântica e rótulos equivalentes; paginação de 20 após seleção. Linhas com real, contagem, dias, média/amostra, participação e expansão dos indicadores de planejamento. Ordenação determinística: real decrescente, nome normalizado, ID; incluir atividades com real ou previsão/dias planejados no período, sem encher tabela com todo cadastro sem fatos/planos.
5. Atividade abre detalhe inline e ação “Ver continuidade” quando houver vínculos; membros identificados e ação de voltar preserva período/categoria/foco. Continuidade pode incluir categoria externa com aviso; seu total não altera distribuição macro.

Teclado/touch acessam todos os controles e valores sem tooltip obrigatório; foco visível, regiões com título, feedback `aria-live` sucinto após navegação explícita (sem anunciar cada atualização do relógio), botões desabilitados com contexto, tabelas/descrições legíveis nos dois temas e sem overflow da página a 320px. Valores nunca dependem de vermelho/verde ou iconografia de sucesso. Não adicionar biblioteca de gráficos nem skeleton com dados falsos. Loading, vazio, sem base, desconectado, pendente, conflito e previsão incompleta são estados distintos.

Alternativas: dashboard de metas e gráficos sem texto não atendem escopo nem acessibilidade; reutilizar componentes do calendário acoplaria semântica visual de previsão/execução ao relatório.

### D7 — Consulta anual, custo e teste

Projetar previsão em janelas mensais/civis com duração seguramente inferior ao limite de 366 dias por chamada, inclusive janelas por fuso das Daily Tasks; deduplicar ocorrências nas bordas por chave antes de recortar e somar. Isso evita estourar o limite anual em ano bissexto com fusos diferentes. Indexar apontamentos por atividade numa passagem, conjuntos de datas por grupo e ocorrências por chave; não percorrer toda a coleção para cada linha renderizada. Guardar índices/projeções somente em memória da conta/consulta.

Fixture de carga inicial: ano bissexto com 10.000 apontamentos finalizados não sobrepostos e 100 séries, incluindo origens, fusos e exceções. Medir duração da projeção e responsividade em ambiente identificado; verificar crescimento limitado pela janela/dados e ausência de expansão histórica infinita. Não estabelecer SLA público arbitrário. Se a medição mostrar bloqueio perceptível, ajustar índices/particionamento em memória, mantendo contrato e sem persistência redundante ou novo serviço.

### Matriz de aceitação e verificações futuras

Todas as verificações abaixo são planejadas, não executadas neste pedido. Fixtures usam relógio e fuso injetados, UTC estável, IDs fixos e expectativas numéricas independentes do projetor. Tarefas referidas estão em [tasks.md](tasks.md).

| AC | Contrato / decisões | Tarefas | Verificação e resultado esperado |
| --- | --- | --- | --- |
| AC-01 | Períodos / D2 | 2.1, 5.1, 6.1, 6.4 | Dia/semana/mês/ano, segunda-feira na virada do ano, fevereiro bissexto, limites e mudança de fuso; macro/micro iguais para a mesma base. |
| AC-02 | Identidade / D5 | 4.1–4.2, 5.3, 6.3 | A→B/C em categorias distintas, homônimo independente e Completed; união sem duplicação e continuidade explícita acessível de qualquer membro. |
| AC-03 | Interseção / D2–D3 | 2.2, 6.1 | Fixture 23h–01h, mês/ano e limites exatos; uma identidade, duração recortada, check-in somente no primeiro recorte. |
| AC-04 | Contagem/dias / D3 | 2.2, 4.2, 6.1 | Dois apontamentos no mesmo dia + um no seguinte em atividades distintas: N=3, D=2 no grupo. |
| AC-05 | Aplicabilidade / D4 | 3.2, 6.2 | 4h previstas + 5h reais incluindo 1h espontânea → +1h; sem previsão/Daily Task, diferença não aplicável. |
| AC-06 | História / D4 | 3.1, 6.2 | Múltiplas vigências, cancelamento, remarcação de fora, conclusão/reativação e previsão já executada mantêm fatos e excluem cancelados. |
| AC-07 | Total/transcorrido / D4 | 3.2, 5.2, 6.2 | Às 10h30, blocos 10h–11h e 14h–15h, real 20min → Ptotal=2h, Ptrans=30min, Δ=−10min; casos passado/futuro/corte inicial. |
| AC-08 | Finalizados / D3 | 2.2, 5.2, 6.1, 6.4 | Aberto atravessando dias/reload não entra em nenhum indicador; fechar atualiza projeção e preserva resumo de execução. |
| AC-09 | Base comparável / D4–D5 | 3.2, 4.2, 5.2, 6.2 | Fixture A/B → total7h/base5h/prev4h/sem2h/Δ+1h, inclusive continuidade entre modalidades; base explicitada e previsão incompleta diferenciada. |
| AC-10 | Frequency / D5 | 3.3, 5.3, 6.3 | Dias planejados deduplicados para blocos/tarefas/fusos; destaque Frequency com duração/média disponíveis, sem cumprimento. |
| AC-11 | Média/participação / D3 | 2.3, 4.2, 5.2, 6.1 | Continuação com N=0 e amostra1; denominador global 1/4=25%; vazio/null, três terços, subsegundo, duração >24h e média agrupada ponderada. |
| AC-12 | Invalidação / D1,D4,D5 | 4.1, 4.3, 6.3–6.4 | Comandos existentes corrigem/excluem/reclassificam/alteram critério/concluem/reativam; relatório se recalcula sem tocar nos fatos nem ressuscitar tombstone. |
| AC-13 | Leitura privada/UI / D1,D6,D7 | 4.3, 5.1–5.4, 6.4–6.5 | Acesso direto/restauração/logout/A→B, offline/conflito/sem base, 21 itens, 320px/desktop/temas/teclado; spies em Repository/outbox/Drive sem escritas adicionais; carga anual limitada. |

Camadas: unitários de período/matemática, contratos com adapters de teste e base controlada, testes de UI/rotas e browser com fixture autenticada. Integração deve exercitar os comandos reais existentes para AC-12, não apenas substituir arrays. Regressões focadas em Quick Actions/calendário/catálogo/sync; suíte obrigatória completa somente na implementação. Não executar dados sintéticos na conta real do titular.

## Risks / Trade-offs

- **Amostra da média difere da contagem por início** → rótulos e tamanho de amostra explícitos, fixture de continuação com N=0; revisão do titular sobre compreensão da apresentação.
- **Tarefas civis e blocos têm convenções de fuso diferentes** → preservar contrato existente, mostrar explicação e fusos de origem, testar consultas em outro dispositivo sem alterar regras.
- **Previsão incompleta ou planejamentos sobrepostos** → avisos e subtotais identificados, sem classificar desempenho ou fingir zero/100%; diferença integral indisponível se incompleta.
- **Ano, muitas séries e cópias de catálogo** → D7, memoização por conteúdo/conta e atualização por minuto; medir antes de adicionar complexidade.
- **Cópia local pendente ou conflitante** → indicar origem e estado; dados remotos só comprovados pelo controller; sem nova política de reconciliação.
- **Campos GitHub divergem do corpo aprovado** → `1.7.0` é a fonte decisória. Status nativo observado Backlog (id 2) e campo Target Version 1.0.0 precisam de capacidade administrativa; não escrever estado aproximado nem considerar atualização feita.
- **Docs gerais ainda descrevem 0.6.2-r3** → registrar aviso existente, adicionar índice da proposta sem alterar `docs/release.json` ou inventar nova release documental.

## Migration Plan

Este planejamento é entregue em `dev` por PR para `main`, com referência à issue #20 e sem palavra-chave de encerramento, mudança de versão, implementação, tag ou deploy. Conferir/reutilizar PR compatível se existente; na consulta inicial não havia `dev` → `main` aberto. Validar OpenSpec estrito, links, release atual, check documental e diff; acompanhar Dev no SHA completo atual. Alterações locais alheias (`docs/templates/issue-workflow.md`, `docs/frontend/`) permanecem fora do commit.

Depois de novo pedido para aplicar: conferir `dev`, decisão de versão e homologação anterior; atualizar pacote/duas versões do lockfile para 1.7.0 e selecionar exclusivamente esta change em `.release.json`, preservando o mapa de arquivos. Não misturar outra versão. Executar instalação por lockfile e lint/tipos/testes/build/browser/release/OpenSpec; abrir imediatamente PR da aplicação para testes locais com instruções. Associar formalmente à issue, com `Closes #20` como padrão que a encerrará no merge do titular, explicando esse efeito; respeitar eventual decisão explícita por fechamento pós-homologação. Cada fix da aplicação no ciclo incrementa patch e alinha pacote, lockfile e alvo no mesmo PR.

Somente titular integra o PR; Dev verde não é merge nem homologação. Após merge, acompanhar Prod do commit final, tag `v<versão>` e SHA, Pages e `version.json`; registrar evidências separadamente da avaliação manual em relatório de release e issue. Prod existente não incrementa versão nem cria commits na main. Sem migração de dados: rollback de código requer nova entrega autorizada em dev com versão/tag novas, preservando documentos e sem mover tags. Arquivamento somente após pedido explícito e verificações pertinentes; manter tarefas/evidências ainda pendentes honestas.

## Open Questions

Não há decisão funcional/material pendente para concluir o planejamento; versão 1.7.0 já aprovada. O titular ainda decide **quando autorizar a implementação**, avalia o resultado/roteiro e faz merge/homologação. A compreensão de média/base comparável e da apresentação deve ser revisada no PR e no teste da aplicação; eventual mudança material exige atualização da proposta antes de aplicar.

Pendências operacionais: obter capacidade/opções para atualizar o campo Status real nas fases de andamento/revisão, e corrigir Target Version estruturado conforme aprovação já existente. Não foi feita mudança nesses campos. Cotação/plano grátis, dispositivos físicos, leitor de tela e jornadas privadas reais precisam de evidência do titular nas tarefas de homologação; sua ausência não é preenchida por testes em fixtures. Não há solicitação de cobrança ou novo serviço.

Reasoning recomendado para aplicar: **alto (high)**, pela combinação de história/vigência, interseções em fusos, duas amostras de contagem e agrupamentos comparáveis, com riscos de números plausíveis porém incorretos.
