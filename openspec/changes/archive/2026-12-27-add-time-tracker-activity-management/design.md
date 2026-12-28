## Context

Ver motivação e fontes em [proposal.md](proposal.md). A aplicação está em 1.1.0; [a entrega da #15](../../../../docs/releases/1.1.0.md) registra publicação, aceite geral e arquivamento autorizado, além de pendências de comprovação real entre dispositivos e cotas. Essas pendências não são testes executados; o pedido atual autoriza planejar #13, e sua implementação exige novo pedido.

Constatações do código:

- `domain/model.ts` já valida categorias, atividades e apontamentos, unicidade, origem acíclica e referências. `normalizeName` já apara/reduz espaços e compara em `pt-BR`. Não há tipos cadastrais próprios, limites de nome nem validação de transições de negócio.
- `RecordVersion` contém identidade/revisão, `payloadVersion: 1` e payload extensível. Atividades já suportam `categoryId`, `criterion`, `modality`, `flexibility`, `status`, `completedAt` e `originActivityId`. Duration/Frequency usam o mesmo registro `time-entry`, sem estrutura alternativa.
- `TimeTrackerController` oferece `readLocal()`, `commit(expectedRevision, mutations)`, assinaturas de estado, sincronização e resolução. A leitura atual não revalida a geração após o `await`; o snapshot observável expõe metadados de armazenamento, não uma projeção de catálogo. Essas lacunas precisam ser tratadas antes de ligar formulários.
- O Repository faz comparação de revisão e persistência integral de snapshot/outbox. IndexedDB usa versão física 1. Não é necessário criar outro banco, documento ou fila.
- A página contém armazenamento e conflitos; `Hub` compõe dependências e limpa sessão. Os testes React/Playwright ainda incluem expectativas da fundação sem formulários. Fixtures permitem `time-entry` realista, mas tipos de planejamento e `occurrenceRef` são deliberadamente incompatíveis nesta versão.

## Goals / Non-Goals

**Goals:** comandos de negócio verificáveis sobre a infraestrutura existente, projeções de leitura sem expor estado mutável, limites claros entre validação do snapshot e validação de transição, proteção de referências e UX que represente salvamento local e remoto corretamente.

**Non-Goals:** construir um framework CRUD, substituir os adapters, criar formatos especulativos para recorrências/exceções ou implementar projetores e execução. As regras dessas futuras integrações terão políticas e testes de contrato, sem aceitar tipos ainda desconhecidos no documento de produção.

## Decisions

### 1. Casos de uso cadastrais sobre os ports existentes

Acrescentar tipos e políticas puras em `domain/activities.ts` e casos de uso em `application/activities.ts`, mantendo os testes de fronteira. A UI recebe uma fachada composta no `Hub`, não IndexedDB, tokens, Drive ou mutações de registros genéricos.

Contratos de aplicação propostos:

| Responsabilidade | Contrato |
| --- | --- |
| Consulta | Snapshot imutável de categorias/atividades, revisão local, elegibilidade das ações e estado de disponibilidade. Assinatura estável para React. |
| Categoria | Criar, renomear e excluir com revisão esperada e confirmação já obtida na UI. |
| Atividade | Criar, editar campos permitidos, concluir, reativar, criar a partir de concluída e excluir. |
| Admissão futura | Política pura que verifica atividade Active para **novos** planejamentos/apontamentos; não nega automaticamente correções de fatos existentes. |
| Unidade local | Ler snapshot da identidade atual e confirmar mutações pela mesma revisão através do controlador existente. |

`readLocal()` será protegido por identidade e geração antes e depois da leitura. A fachada recompõe a projeção quando o controlador publica leitura, commit, recepção remota, resolução ou limpeza de sessão; a geração também invalida projeções e promessas tardias. Não colocar `LocalState`, outbox ou payload mutável diretamente no estado dos formulários.

Cada comando lê o snapshot atual, confere a revisão capturada pelo formulário e a revisão do registro, calcula dependências, valida a transição e prepara a mutação com ID/revisão injetados por runtime. `commit` conserva comparação de revisão, validação integral e transação única. Mesmo que haja releitura interna, um comando com revisão obsoleta deve ser rejeitado; não reaplicar automaticamente uma exclusão ou conclusão sobre dados novos. Uma edição sem diferenças normalizadas é no-op, sem nova revisão ou outbox.

Erros de negócio discriminam campo inválido, duplicação, referência, ação incompatível e revisão obsoleta; falhas locais e condições remotas continuam distintas. A UI mantém rascunho para revisão quando há erro local ou obsolescência da mesma conta. Trocar conta, sair ou expirar limpa rascunhos, projeções e seleções.

Alternativa descartada: componentes chamarem `readLocal`/`commit` e montarem payloads por conta própria. Isso espalharia invariantes e permitiria comandos parcialmente validados.

### 2. Modelo cadastral compatível e limites de entrada

Manter `schemaVersion: 1`, versão física IndexedDB 1 e `payloadVersion: 1`; categorias/atividades já existem no contrato. Usar união discriminada para Daily Task sem `flexibility` e Time Block com Fixed/Flexible. Nunca persistir `undefined`; omitir campos não aplicáveis. UUIDs identificam registros; nomes não são chaves.

Para gravação de nomes, aparar extremidades e reduzir `\s+` a um espaço. Exigir 1–120 pontos de código Unicode no texto resultante; contar pontos de código, não unidades UTF-16. Reutilizar `normalizeName` para igualdade, preservando acentos e evitando alterar a política de equivalência já publicada. O nome normalizado visual conserva caixa escolhida pelo usuário. Não usar apenas `maxLength` HTML para validar esse limite.

Unicidade de categoria considera registros não excluídos; de atividade considera apenas Active na categoria atual, excluindo o próprio ID em edição. Reativar ou transferir exige a mesma conferência. Completed podem compartilhar nomes. Nomes de versões anteriores acima do novo limite continuam legíveis e preservados; a restrição se aplica ao nome informado em criação/renomeação, sem truncar importações ou bloquear ações que não alteram o nome legado.

Atualizações copiam o registro/payload existente e alteram somente campos permitidos e revisão, preservando extras compatíveis. `originActivityId` é definido na criação derivada e não é um campo livre de edição. Novos tipos ou versões desconhecidos continuam bloqueando gravação; não ignorar registros para produzir catálogo vazio.

Alternativas descartadas: migrar o documento inteiro por novos tipos TypeScript; retirar acentos da comparação; duplicar nome/categoria em cada apontamento. Nenhuma é necessária e a última congelaria indevidamente a classificação histórica.

### 3. Transições e interpretação histórica

O critério Duration/Frequency é mutável porque ambos usam os mesmos instantes e vínculos de `time-entry`. Nenhum apontamento é convertido ou regravado. A análise futura consulta critério e categoria atuais. A modalidade é comparada com o registro anterior e nunca muda; flexibilidade exige Time Block e ausência de qualquer planejamento associado, inclusive histórico.

Separar validação de estado de validação de comando/transição: histórico de atividade atualmente Completed é válido e não deve ser recusado pelo simples estado atual. As políticas de admissão impedem criação futura de planejamentos/apontamentos para Completed, mas não eliminam fatos nem proíbem correções históricas. A imutabilidade de modalidade também será conferida no caminho de commit e, havendo base conhecida, ao aceitar reconciliação/resolução; não confiar somente em controle desabilitado no formulário.

Concluir exige confirmação explícita e grava `status: Completed` e `completedAt` UTC obtido do runtime. Para suportar mais de um ciclo sem apagar o período anterior, adicionar campo opcional `completionPeriods: [{completedAt, reactivatedAt}]`, contendo períodos fechados. Quando Completed, `completedAt` indica o período aberto atual; quando Active, esse campo é omitido. Reativar acrescenta o par fechado ao histórico e retira somente o marcador aberto. Os intervalos são ordenados, não sobrepostos e com reativação posterior ou igual à conclusão; relógio incompatível produz erro explícito.

Ausência de `completionPeriods` equivale a lista vazia, sem escrever migração apenas por leitura. Uma atividade Completed de 1.1.0 usa seu `completedAt` existente no primeiro fechamento do período. Validar campos opcionais quando presentes e preservá-los em edição, transporte e resolução. A futura #16 utiliza esses fatos para respeitar interrupções da projeção; esta entrega não materializa, retoma ou cancela ocorrências.

Criar a partir de Completed abre formulário pré-preenchido (nome, categoria, critério, modalidade e flexibilidade aplicável); o usuário pode alterá-los antes de confirmar. Gera novo ID Active e `originActivityId` apontando para a fonte, sem copiar histórico ou intervalos de conclusão. A origem deve continuar existente, não excluída e Completed no comando, conferida na revisão esperada. Reativação posterior da fonte não invalida a referência.

Alternativa descartada: apagar `completedAt` ao reativar sem preservar os períodos. Isso perderia informação necessária a BR-025 na retomada de recorrências.

### 4. Dependências e exclusão conservadora

Calcular os impedimentos sobre o **mesmo snapshot/revisão** usado no comando; não consultar referências fora da unidade local e depois salvar sem pré-condição. Registros excluídos não contam como vínculos utilizáveis; seus tombstones/cópias de recuperação continuam preservados.

| Operação | Impedimentos |
| --- | --- |
| Excluir categoria | Qualquer atividade não excluída, Active ou Completed, na categoria. |
| Alterar Fixed/Flexible | Qualquer planejamento associado, inclusive histórico. |
| Concluir atividade | `time-entry` aberto; compromisso individual futuro não resolvido. Recorrências futuras somente virtuais não impedem. |
| Reativar | Colisão de nome Active na categoria ou estado incompatível. |
| Excluir atividade | Qualquer apontamento não excluído; planejamento/exceção preservados; atividade não excluída que a referencie como origem; outros vínculos protegidos conhecidos. |

Para vínculos sem apontamento, a decisão desta proposta é bloquear exclusão e informar dependências; não remover configurações, exceções ou origem em cascata. Sem vínculos protegidos, excluir Active ou Completed mediante confirmação e criar tombstone com revisão anterior. A UI pode orientar concluir em vez de excluir quando existe histórico.

O módulo atual calcula referências de categoria, origem e `time-entry`. A política pura de elegibilidade recebe também um resumo tipado de dependências de planejamento (`hasSchedules`, `hasUnresolvedFutureCommitments`, `hasOtherProtectedLinks`), validado por fixtures de contrato. A implementação de produção 1.2.2 fornece ausência dessas dependências somente porque o codec atual rejeita seus tipos; não deve tratar tipos desconhecidos como ausência. Em #16, o resumo será calculado das entidades daquela entrega no mesmo snapshot, incluindo regras temporais civis próprias. Não criar adapter, schema de Schedule ou dados falsos agora.

Uma mescla que une criações equivalentes, categoria excluída com atividade nova, origem excluída com derivação ou Completed com execução aberta deve preservar versões e bloquear publicação inválida. Verificações de integridade alcançam commit, recepção, reconciliação e resolução; a UI não oferece bypass de validação. Testar essas combinações complementa a política existente da #15.

### 5. Gerenciamento dentro da rota existente

Manter o acesso privado e os temas do shell, com rotas próprias `/#/time-tracker/activities`, `/#/time-tracker/categories` e `/#/time-tracker/sync`. A raiz encaminha para Atividades. Submenu interno com links e indicação da página atual permanece em todo o módulo. A proteção de sessão alcança acesso direto e refresh de qualquer subrota. O controlador permanece ativo durante a navegação interna.

Atividades e Categorias usam tabela semântica, busca por nome, botão de criação e ações por registro. Atividades acrescenta filtros por estado e categoria. Filtrar antes de paginar; 20 registros por página; filtros retornam à primeira página, remoções ajustam a página ao último índice disponível. Exibir total, intervalo e Anterior/Próxima com limites desabilitados. No celular, linhas recebem disposição vertical com rótulos de colunas, mantendo ações acessíveis e sem rolagem horizontal da página.

Sincronização concentra inicialização, conexão, leitura/confirmação remota, falhas e resolução de conflitos. Cadastro não compartilha a página com o painel de infraestrutura. Sem base local, o cadastro orienta abrir Sincronização. Formulários e confirmações aparecem somente na página cadastral correspondente.

Formulários têm labels, ajuda curta para critério/modalidade e erros associados (`aria-describedby` e anúncio de falha). Exibir Duração/Frequência, Bloco de horário/Tarefa diária e Fixo/Flexível, mantendo os enums do contrato. Edição mostra modalidade como informação imutável; flexibilidade indisponível apresenta motivo. Concluídas permitem consulta, edição dos campos permitidos, reativação e criação derivada. Filtros não alteram dados; ordenar nomes em `pt-BR`, usando ID para desempate.

Excluir e concluir abrem confirmação contextual com nome e consequência; cancelar não escreve. Nova atividade derivada exige confirmação do formulário. Durante envio local, bloquear submissão repetida; depois do commit local, fechar formulário e atualizar lista mesmo que Drive ainda esteja pendente. Erro remoto não representa falha cadastral nem exige recriar o cadastro. Conflito ou formato incompatível mantém consulta utilizável, mas bloqueia mutações e encaminha para recuperação existente.

Sem categorias, orientar cadastro da primeira. Sem base local inicializada, mostrar ativação existente e motivo do bloqueio; não criar outro fluxo de bootstrap offline ou consentimento automático. Com base local disponível e login válido, Drive desconectado não impede cadastro. Armazenamento e recuperação ficam na página Sincronização, com mensagem da 1.1.0 sobre cadastros futuros atualizada para as features ainda não entregues.

Alternativas descartadas: novos destinos globais ou abas para features indisponíveis, JSON na UI e habilitar edição sem base local. A rota e componentes existentes já comportam esta etapa.

### 6. Verificação e rastreabilidade

| Aceitação da issue #13 | Evidência planejada |
| --- | --- |
| AC-01–02 | Políticas de nome/categoria, casos de uso e UI de confirmação; inclusão de atividades Completed. |
| AC-03–04 | Matriz critério/modalidade/flexibilidade, nomes equivalentes, limites e unicidade na mesma categoria. |
| AC-05–06 | Edição preservando ID, extras, apontamentos e categoria/critério consultáveis sem implementar relatórios. |
| AC-07 | Validação de transição em aplicação/commit e fixtures de dependências históricas de planejamento. |
| AC-08–09 | Ciclos de conclusão, fatos UTC e impedimentos por execução aberta/compromissos; projeção integrada reservada a #16. |
| AC-10–11 | Reativação com colisão, nova origem, ciclos, exclusão protegida e tombstones. |
| AC-12 | IndexedDB real, edição sem Drive, refresh, reconexão, segundo contexto sequencial e regressão de Mangás/Conexão. |

Reutilizar Vitest, Testing Library e Playwright. Testar revisão alterada por outra aba/recepção remota, falha local, rejeição sem outbox, operações sem diferença, promessas após logout e conflito de nomes na mescla. Preservar a suíte de armazenamento e ajustar apenas as expectativas que mudam com os cadastros. Dados futuros de planejamento ficam nas entradas da política em testes, sem relaxar o codec; fixtures de apontamentos usam o formato já suportado. Fixtures e APIs de teste permanecem ausentes do bundle publicado.

A homologação real poderá usar categorias/atividades escolhidas pelo titular e conferir leitura no celular depois da confirmação remota no computador. Bloqueios dependentes de execução/planejamento são comprovados por contrato agora e pelas jornadas integradas em #16/#18. Registrar separadamente essas evidências e as pendências da entrega anterior, sem declarar que mocks demonstram login/Drive reais.

## Risks / Trade-offs

- **Ausência de features consumidoras de planejamento** → políticas com resumo de dependências e testes controlados; integração obrigatória nas changes #16/#18, sem afirmar homologação funcional antecipada.
- **Estado local muda enquanto formulário está aberto** → revisão esperada e rejeição explícita; manter rascunho apenas na mesma identidade para revisão manual.
- **Campos novos de ciclo de vida precisam sobreviver a clientes anteriores** → extensão opcional compatível, testes de round-trip e preservação de extras; orientar atualização dos dois dispositivos antes do uso sequencial. Rollback oculta gerenciamento, não apaga fatos.
- **Catálogo legado com nome maior que o limite novo** → preservar leitura e operações sem renomeação; exigir limite ao informar nome novo, sem truncamento ou migração destrutiva.
- **Regras válidas por dispositivo tornam-se inválidas após mescla** → validação integral e cópias de recuperação da #15, com cenários de referências e duplicação.
- **Conectividade e duração da sessão variam** → salvar somente em base local válida; distinguir confirmação local/remota e não prometer uso offline sem identidade validada ou sincronização com app fechado.

## Migration Plan

1. Em novo pedido de implementação, conferir `dev`, alvo 1.2.2 e entrega/aceite anterior registrado. Preservar as pendências reais em vez de marcá-las como executadas.
2. Implementar tipos, políticas, casos de uso e projeções; manter documento/banco existentes e campos opcionais sem regravação apenas por leitura. Testar dados vazios e payloads de 1.1.0 antes da UI.
3. Integrar a interface, atualizar documentação do contrato/índice e registrar roteiro/evidências da 1.2.2. Não alterar retrospectivamente relatórios da 1.1.0 nem iniciar outra feature.
4. Alinhar `package.json`, versões do lockfile e `.release.json` exclusivamente à change desta entrega; remover seleção da change 1.1.0 da entrega atual sem alterar seu arquivo histórico. Executar lint, tipos, testes, build, Playwright, release e OpenSpec estrito em Node 22.
5. Abrir imediatamente o PR `dev` → `main` com resultado e instruções `npm ci` e `npm run dev -- --host 127.0.0.1`, versão esperada e roteiro de categorias/atividades, inclusive refresh e Drive desconectado após inicialização. Fixes relatados da aplicação incrementam patch em pacote/lockfile/alvo no mesmo PR.
6. Aguardar merge exclusivo do titular. CI roda no PR; produção valida commit final, cria tag `v<versão-final>` e publica no mesmo workflow, sem incrementar versão ou criar commits em `main`. Conferir versão publicada, tag/SHA, execução e URL, e registrar homologação antes da próxima implementação.

A proposta em si altera somente OpenSpec, mantendo pacote/lockfile, `.release.json` e `docs/release.json` intactos. Seu PR de planejamento não entrega aplicação 1.2.2 nem solicita tag documental. Rollback da implementação preserva banco/documento e campos desconhecidos; não mover tag nem fazer downgrade destrutivo de schema.

## Correção de revisão — 1.2.2

A execução Dev 52174045745 reproduziu falha no cadastro: a sincronização de categoria avançou a revisão local entre leitura e commit da nova atividade, apesar de não modificar os registros. O formulário agora captura identidade do documento e cópia completa dos registros. Uma revisão diferente só é tolerada quando ambos permanecem iguais, em duas conferências: caso de uso e commit transacional. Alteração real de qualquer registro ou de documento continua exigindo revisão manual. A transação ainda compara a revisão física mais recente e reavalia a base em cada tentativa; não ignora conflitos nem descarta metadados/outbox.

Regressões determinísticas cobrem metadados antes da leitura e antes do commit, alterações reais e identidade de documento diferente. O Playwright segura a resposta da primeira atualização remota, abre o formulário e libera a confirmação antes de salvar, sem sleeps ou retries para mascarar a falha.
