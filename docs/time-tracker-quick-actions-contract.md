# Quick Actions do Time Tracker — 1.6.1

Implementação da [issue #19](https://github.com/jcntck/jcntck.github.io/issues/19), conforme a [change](../openspec/changes/archive/2027-01-01-add-time-tracker-quick-actions/proposal.md). Histórico inicial no [relatório 1.6.0](releases/1.6.0.md); produção e homologação final registradas no [relatório 1.6.1](releases/1.6.1.md). Specs sincronizadas e change arquivada administrativamente após conferência de merge, CI, tag e site real.

## Onde usar

O painel Ações rápidas está em Calendário, Apontamentos, Atividades, Categorias, Planejamentos e Sincronização, com a proteção privada do módulo. Na seção Calendário fica abaixo de todo o calendário, na mesma ordem visual e de teclado; nas outras seções mantém a posição após o submenu. Não aparece nos outros módulos. Sem base local utilizável, orienta ativação/recuperação; abrir o painel não cria dados nem pede consentimento Google automaticamente.

Iniciar sem execução aberta e finalizar explicitamente usam agora, sem formulário de horário. Cadastro mínimo e associação ambígua exigem seus campos/escolhas. Selecionar a própria atividade ativa não altera dados. Correções, retroativos, exclusões e planejamento detalhado continuam nos seus fluxos existentes.

## Contexto de agora

Sugestões usam agora, independentemente do período navegado no calendário. Mostram execução aberta, todos os Time Blocks ainda sem fato vinculado que contêm agora (início inclusivo, fim exclusivo), próxima previsão de menor início futuro e Daily Tasks de hoje ainda não atendidas. Empates/sobreposições permanecem disponíveis para escolha; não há recomendação por frequência.

A próxima previsão usa busca finita até 366 dias no fuso de exibição; ausência não afirma que inexista planejamento além dessa janela. Canceladas, inválidas, atividades concluídas/excluídas não oferecem execução. Referências completas distinguem ocorrências da mesma atividade. Tarefas preservam data civil/fuso, incluindo remarcações. Relógio/consulta não materializa ocorrências nem grava dados/fila/Drive.

Uma Daily Task é atendida quando há apontamento não excluído da sua referência completa, ou execução da mesma atividade no seu dia/fuso: check-in no dia ou duração positiva intersectando o dia. Aberto conta imediatamente pelo check-in; início ontem pode contar pela interseção positiva hoje. Limites civis reais tratam dias DST de 23/25h. Aberto futuro por relógio incompatível não fabrica evidência de hoje.

Execução espontânea pode atender duas séries da mesma atividade no mesmo dia/fuso, sem fabricar vínculo factual. Correção/exclusão da última evidência devolve a sugestão. Favoritas/calendário permitem repetir. Isso não é central de pendências ou relatório de cumprimento.

## Favoritas e formato

Favoritas referenciam atividades sem duplicar cadastro nem copiar nome/categoria. Adicionar/remover/mover salva configuração por conta; páginas de vinte itens não limitam a quantidade persistida. Movimento entre páginas é permitido. Nome/categoria exibem dados atuais. Concluída/excluída fica indisponível para executar, mas removível no gerenciamento; reativação recupera posição. Remover favorita preserva atividade/planejamento/histórico; não impede exclusão cadastral elegível.

Registro `quick-action-preferences`, id `00000000-0000-4000-8000-000000000019`, payloadVersion 1, payload `activityIds` como array ordenado de UUIDs únicos. Envelope schemaVersion 1 e IndexedDB versão 1 permanecem. Ausência equivale a lista vazia, sem escrita de migração; remover todas salva array vazio. Referências exigem atividade conhecida, aceitando tombstone; não restauram cadastro nem descartam ausência silenciosamente.

Usa operações, revisões, fila e recibos do documento próprio Time Tracker. Não usa localStorage/Mangás. Mescla com apontamentos independentes é possível. Ordens divergentes exigem escolher lista inteira; UI identifica nomes/categoria/ordem/indisponibilidade. Esvaziar na resolução escolhe lista vazia. Não há LWW nem junção automática de posições.

Clientes antigos bloqueiam tipo desconhecido preservando cópias, sem publicar documento reduzido. Downgrade não apaga preferências para contornar o bloqueio; atualizar cliente ou recuperar preservando cópias.

## Troca e cadastro espontâneo

Escolher outra atividade com execução aberta mostra origem/destino/vínculo. Continuar troca é a primeira confirmação; Confirmar troca é a segunda. Escolha de ocorrência ou preenchimento cadastral não substitui as confirmações. Cancelar/Escape não altera cadastro, apontamentos ou fila da troca; undo não é prevenção principal.

O instante UTC final é capturado uma vez antes da leitura assíncrona. Checkout anterior/check-in seguinte recebem exatamente esse instante, inclusive milissegundos. Preparação é em memória; um commit com revisão esperada salva checkout, cadastro opcional, check-in e intenção de sync. Validação do estado completo e transação local impedem parcial. Falha local mantém origem aberta; não há compensação por criar outro apontamento da origem.

Metadados remotos não invalidam base factual igual. Mudança real de documento/registros, conta, execução ou vínculo na fronteira de horário/dia exige nova revisão; troca não é reaplicada automaticamente. Associação segue #18: referência explícita válida, zero candidatas como espontâneo, uma automática, várias com escolha ou espontâneo. Filtro visual não remove candidatas do domínio.

Cadastro mínimo usa nome/categoria existente/critério Duration ou Frequency e modalidade inicial Daily Task; Time Block exige Fixed/Flexible antes de confirmar. Cadastro e início/troca são salvos juntos, sem atividade avulsa em cancelamento/falha. Modalidade fica imutável após cadastro. Categoria ausente orienta cadastro completo; planejamento necessário orienta fluxo normal, sem categoria fictícia, horário ou recorrência implícita.

## Falhas e acessibilidade

Sucesso só após persistência local. Falha remota/resposta perdida conserva dados e operação durável após reload da mesma conta. Sync exige sessão/autorização/rede e módulo/aba ativos; seguir pendência/retry/conflitos em Sincronização. Recibos precisam reconhecer todas as transições antes de retirar a operação da fila. Não repetir comando de negócio para corrigir sync.

Atomicidade é local, sem transação distribuída no Drive, locking global offline ou automação com aplicação fechada. Logout/troca/expiração remove painel/confirmação/rascunhos, preservando pendências por conta.

Teclado/toque: controles nomeados, reordenação por botões, foco visível/contido no diálogo, Escape e retorno ao controle de origem ou resumo estável. Quando tarefa some após iniciar, foco retorna ao painel. Duração não é anunciada continuamente. Temas/nomes longos não exigem overflow horizontal; grupos recolhíveis preservam execução e ações principais. Leitor de tela e dispositivos físicos exigem evidências específicas separadas da automação.

Voltar ao [índice](README.md).
