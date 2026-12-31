# Contrato de armazenamento do Time Tracker — 1.5.0

Estado: implementação publicada em 1.1.0; change arquivada com pendências documentadas em [add-time-tracker-persistence-sync](../openspec/changes/archive/2026-12-27-add-time-tracker-persistence-sync/proposal.md), issue [#15](https://github.com/jcntck/jcntck.github.io/issues/15). Publicação e homologação são registradas no [relatório da entrega](releases/1.1.0.md). Este contrato não descreve a biblioteca de Mangás nem substitui sua política manual.

## Fronteiras e uso

Extensão 1.5.0: os commits de apontamentos passam a operações reais de [Time Tracking](time-tracker-tracking-contract.md), com o mesmo documento, IndexedDB, codecs, revisões e fila. Validadores de execução são compostos com Scheduling e injetados nos três pontos de entrada. Futuro é validado no comando; leitura remota não apaga histórico por discrepância de relógio. Intervalos/referências são validados integralmente antes de publicar; histórico fechado Completed permanece válido.

Excluir apontamento exige duas confirmações e conserva deleted/previousRevision/payload. Cópia antiga não restaura a entrada; divergência ou base não confiável mantém conflito/recuperação. O painel mostra atividade e limites reais para seleção manual, sem publicar dois abertos, sobreposição ou vínculo inválido. Provas de resposta perdida, edição durante envio, tombstone e conta A/B estão no [relatório 1.5.0](releases/1.5.0.md), separadas da homologação física Google/Drive.

O domínio em `src/modules/time-tracker/domain` valida fatos e reconcilia registros. A aplicação recebe `TimeTrackerRepository`, `TimeTrackerRemoteStore`, `DriveAccessPort` e `SyncRuntime`. Domínio/aplicação não importam IndexedDB, fetch, JSON, React ou integrações. Codecs e transporte ficam em `adapters`. Há testes que conferem essas dependências.

O Repository lê um estado por proprietário e substitui integralmente esse estado somente quando `expectedRevision` coincide com a revisão persistida. O controlador prepara commits com pré-condições antes/depois; projeção e outbox são confirmadas juntas. A Promise resolve no evento `complete`, não no sucesso isolado de um `put`. Falha de transação mantém o estado anterior e não informa salvamento. Não existe fallback silencioso para memória ou localStorage.

O controlador oferece assinaturas `getSnapshot`/`subscribe`, ativação/desativação, inicialização explícita, commit de contrato, sincronização, repetição e resolução de conflitos. Na entrega 1.1.0 os commits de entidades eram usados somente em fixtures. A 1.2.2 acrescenta os casos de uso e formulários cadastrais descritos abaixo, sem gerador de dados de demonstração.

## Estado local e identidade

Banco IndexedDB exclusivo `my-hub-time-tracker`, versão física 1. Os stores `accounts`, `records`, `outbox`, `attempts`, `conflicts` e `recovery` particionam seus conteúdos pelo Google subject validado. `records` guarda o mapa de registros da conta em uma unidade de snapshot; as demais informações ficam nos stores correspondentes e participam da mesma transação.

O estado inclui revisão local, documento projetado, base remota, operações, lote de envio, reserva de fileId, conflitos, cópias de recuperação, contagem de retentativas e última leitura/confirmação. Campos privados de credenciais não pertencem a esses tipos. Ausência de banco/cache não comprova ausência de documento remoto. Conteúdo incompleto, versão física futura, bloqueio de upgrade ou payload inválido não autoriza reset, downgrade ou `deleteDatabase`.

Acesso pressupõe `AuthSession` válida e a mesma identidade Google. Logout/troca limpam a visão e os agendamentos, preservando os estados duráveis por conta. Tokens Drive são voláteis, gerenciados por `DriveAuthorization`, e não são restaurados no refresh. Uma requisição captura credencial e geração; não pode usar a credencial de uma conta posterior. Uma escrita já aceita pelo servidor pode terminar após logout, mas sua resposta não restaura a visão anterior na nova conta.

As transações e revisões esperadas protegem alterações locais entre abas. Web Locks serializa os ciclos Drive da mesma conta na origem; sem suporte, o envio fica bloqueado, mantendo leitura e commit local. BroadcastChannel envia apenas um sinal de invalidação, sem dados ou identidade. Navegadores/perfis/origens diferentes têm armazenamentos distintos.

## Documento e versões

Nome: `my-hub-time-tracker.json`. MIME: `application/json`. Descoberta: `appProperties.myHubDocument = time-tracker-v1`, com `trashed=false`, paginação completa e exatamente um candidato. O nome não é identidade. `fileId` e link são metadados locais; `documentId` identifica a biblioteca no corpo.

O envelope tem `schemaVersion: 1`, `documentType: my-hub-time-tracker`, `documentId`, `revision`, `records` e `receipts`. A versão do envelope é independente da versão física IndexedDB e da aplicação. Extensões compatíveis são preservadas. Tipo, schema ou payloadVersion desconhecido bloqueia escrita em vez de publicar uma versão incompleta.

Cada registro tem `kind`, UUID estável `id`, UUID `revision`, `payloadVersion: 1` e payload. Exclusão acrescenta `deleted` e `previousRevision`; ausência simples não é exclusão. Os tipos estruturais atuais são categoria, atividade e apontamento. O apontamento registra UTC e término nulo para execução aberta, sem duração persistida nem check-out inferido. Duration/Frequency compartilham a mesma estrutura de execução. Referências de planejamento usam o codec/validador de Scheduling desde 1.3.0; uma referência não suportada bloqueia escrita.

A fundação 1.1.0 transportava somente exemplos de configurações/exceções por codecs injetados nos testes. Desde 1.3.0, Scheduling persiste configurações históricas e exceções e projeta recorrências sem materialização. Favoritos continuam reservados à #19.

Somente consulta completa e bem-sucedida com ausência confirmada habilita “Ativar armazenamento do Time Tracker”. Essa ação cria um envelope vazio real, com intenção local e fileId pré-gerado persistidos antes do POST. Após perda de resposta/409, a aplicação confere o remoto e a mesma reserva; não cria outro arquivo automaticamente. Documento conhecido desaparecido, inacessível, duplicado ou trocado bloqueia substituição.

Uploads têm limite técnico de 4 MiB UTF-8. Não há truncamento nem compactação automática de exclusões/recibos para caber; os dados locais permanecem disponíveis com indicação de limite. Imagens, tokens e dados de Mangás não são copiados para o documento.

## Reconciliação e exclusões

A mescla compara base confirmada, projeção local e remoto recém-lido por identidade/revisão. Mudanças independentes compatíveis são unidas. Mudanças divergentes na mesma identidade, revisão igual com conteúdo diferente, ausência de registro da base sem tombstone e divergência sem base conhecida ficam bloqueadas para conferência. Relógios e nomes não escolhem vencedores nem identificam automaticamente registros iguais.

Após mesclar, validar o conjunto inteiro: referências, unicidade de nomes, no máximo um apontamento aberto, término posterior ao início e ausência de sobreposição real. Os intervalos são `[início, fim)`, permitindo adjacência; um aberto ocupa até infinito. Histórico válido de atividade concluída permanece. Blocos planejados sobrepostos de fixtures não são tratados como intervalos reais simultâneos.

Tombstones impedem restauração por cópia antiga. Exclusão concorrente com edição exige decisão. Recibos e tombstones não são purgados nesta entrega. Cada operação conserva seu ID e transições de revisão; a confirmação verifica os recibos e o efeito atual, ou um caminho de transições até a revisão corrente quando houve uma publicação posterior. Mesma revisão com payload adulterado não comprova confirmação.

Lotes capturam um conjunto finito de operações e são persistidos antes da rede, junto com base/candidato de recuperação. Uma edição durante envio fica em operação posterior. Releitura confirma apenas IDs comprovados; atualizar base, remover operações e reaplicar as posteriores é outra transação integral. Falha dessa confirmação local mantém a tentativa para reconhecimento no próximo ciclo, sem novo efeito lógico.

Conflitos guardam base, local, remoto e motivo. A interface permite revisar uma seleção por identidade/conjunto afetado, cancelar/adiar ou confirmar uma combinação válida. Alterações independentes são preservadas. Exclusões são explícitas; apontamentos exigem dupla confirmação. A seleção passa novamente por validação e conferência remota antes de publicar. Seleção inválida mantém o bloqueio. Não há editor genérico de JSON nem botão para sobrescrever o documento inteiro com uma das cópias.

## Automação e falhas

Há debounce de 750 ms e ciclos finitos com módulo ativo, aba visível, rede disponível, login e autorização válidos. Ativação/retorno, foco/visibilidade após revalidar login, retorno da rede e commits podem retomar. Não há polling, popup automático ou sincronização com aplicação fechada. Conexão e Mangás preservam suas ações manuais e não compartilham a fila do Time Tracker.

Rede, 429, 5xx e 403 com motivo de quota recebem backoff exponencial com jitter e `Retry-After` quando fornecido, até cinco retentativas por episódio; contador e próximo instante sobrevivem ao refresh. Depois é necessária ação explícita. 403 de permissão, documento conhecido ausente, formatos incompatíveis e conflitos não são classificados como falha transitória. Expiração exige reconexão explícita da mesma conta.

A interface distingue salvo neste dispositivo, aguardando envio, sincronizando, confirmado remotamente, falha e conflito. Última leitura e última gravação confirmada são diferentes. Ler sem mudanças não cria operação ou arquivo. “Confirmado no Drive” é resultado de releitura, não de preparar ou enfileirar uma alteração.

## Observabilidade e limites

O adapter aceita callback de métricas com método, categoria de endpoint, status, bytes enviados e duração. Hub agrega somente contagens em memória por sessão; logout limpa o agregado. Sem URLs de arquivos, subject, token ou payload. Os testes de transporte verificam essas métricas; DevTools permite conferir as chamadas reais na homologação.

Esta é uma solução para alternância sequencial. A leitura anterior e a releitura posterior não são locking distribuído ou compare-and-swap. Aguardar confirmação no dispositivo anterior e conferir no próximo. Corridas detectadas bloqueiam e preservam cópias; não há garantia de exclusividade global durante uso simultâneo/desconectado. IndexedDB não substitui backup e pode ser apagado/evicto pelo navegador.

A configuração gratuita e as cotas efetivas do projeto Google são conferidas pelo titular na homologação, sem ativar billing ou ampliar plano. A estimativa de quota precisa acompanhar os métodos efetivamente observados; não confundir requisições com unidades de quota.

Voltar ao [índice da documentação](README.md).

## Gerenciamento cadastral — 1.2.2

Entrega publicada em 1.2.2 pelo PR #27, com aceite geral de fechamento registrado no [relatório](releases/1.2.2.md). `ActivityService` executa comandos com revisão esperada e `TimeTrackerController` publica uma cópia do catálogo. A leitura valida a geração da sessão antes e após a Promise; a UI não lê IndexedDB nem monta mutações físicas. O catálogo da conta anterior e seus rascunhos são removidos na troca de identidade.

Categorias e atividades continuam em payloadVersion 1 e no mesmo documento/banco. Nomes novos/alterados têm de 1 a 120 pontos de código Unicode após aparar e reduzir espaços; a comparação ignora caixa/espaços e preserva acentos. Nomes legados extensos não são truncados. Categoria atual e critério atual orientam interpretações históricas sem regravar apontamentos. Modalidade é imutável; campos adicionais compatíveis são preservados.

`completionPeriods`, opcional, contém pares UTC `completedAt`/`reactivatedAt` fechados e ordenados. Completed mantém também `completedAt` aberto atual; reativar fecha esse período sem eliminar os anteriores. Ausência da lista equivale a lista vazia. Nenhum novo planejamento ou apontamento é implementado nesta etapa.

Excluir categoria exige ausência de atividades, inclusive concluídas. Excluir atividade exige ausência de apontamentos não excluídos e referências de origem. A política `guardAction` recebe resumo de planejamentos/compromissos futuros/outros vínculos para testes de contrato; os tipos de planejamento continuam rejeitados pelo codec. #16 deve calcular esse resumo no mesmo snapshot ao introduzir suas entidades. `requireActive` é o contrato de admissão para novas operações; correção histórica não depende somente do estado atual. Não há cascata, restauração silenciosa ou exclusão física dos tombstones.

Nenhuma mudança de versão física, novo documento ou migração destrutiva é necessária. Atualizar ambos os dispositivos antes do uso sequencial; rollback preserva campos e dados, mas oculta cadastros. A prova funcional de planejamento/check-in pertence a #16/#18.

Na 1.2.2, metadados de envio podem avançar a revisão sem invalidar o formulário. O caso de uso e o commit comparam documento e mapa integral de registros com a base capturada. Somente igualdade completa permite usar a revisão física atual; registros/documento alterados, conflitos e mudança de identidade continuam bloqueando. A gravação mantém pré-condições e atomicidade de dados/outbox.

## Planejamentos — 1.3.0 publicada

A nova espécie `schedule` usa o envelope v1 existente e contém snapshots de configurações, segmentos e exceções. A referência de ocorrência é `{scheduleId, ruleId, nominalDate}`, validada contra o histórico da mesma atividade. Instantes de eventuais/exceções são UTC; regras recorrentes guardam data/hora civil e fuso IANA. Tarefas diárias continuam sem duração prevista. Detalhes e uso: [contrato de planejamento](time-tracker-scheduling-contract.md).

O composition root fornece o mesmo contexto temporal aos codecs e ao controller. Cliente antigo rejeita o tipo desconhecido e bloqueia escrita; não há migração por leitura, novo banco ou novo documento. Snapshots, cancelamentos, outbox, tentativas e recuperação mantêm o limite existente de 4 MiB UTF-8 por upload, sem truncamento automático. Dados locais permanecem recuperáveis quando o limite impede envio.

As dependências de planejamento agora são calculadas sobre o estado transacional: configurações históricas protegem exclusão/flexibilidade; compromissos individuais ainda aplicáveis bloqueiam conclusão. Períodos de conclusão suprimem projeção futura, preservando configurações, fatos e referências anteriores. A edição grava snapshot e intenção na mesma transação. Séries independentes mesclam; divergência na mesma série exige resolução explícita, com versões preservadas.
