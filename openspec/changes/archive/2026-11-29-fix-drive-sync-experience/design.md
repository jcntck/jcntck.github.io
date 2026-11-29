# Design

## Context

Ver motivação em [proposal.md](proposal.md). Há uma única `CloudSession` por hub, com cache por identidade e operações pendentes/encadeadas. `useDriveActions.run()` já autoriza e tenta continuar o envio; falta garantir a conclusão do ciclo em todos os caminhos.

Leitura do código da `0.5.6` encontrou:

- `driveNotice()` retorna `null` para `phase: disconnected` com snapshot conhecido e sem pendência. O teste de `Notice` exige esse resultado; precisa mudar junto.
- `CloudSession.sync()` chama `reload()` e retorna quando não há pendência inicial. `reload()` pode gerar uma pendência ao mesclar cache e Drive, exigindo outro clique.
- Cada `sync()` envia uma única operação. A fila posterior pode continuar pendente, sobretudo por misturar amostra técnica e biblioteca.
- `DrivePanel` alterna entre chamada direta a `sync()` e o hook; biblioteca usa o hook. A intenção manual deve ter a mesma semântica nos dois consumidores.

A spec principal ainda contém o cenário “Login restaurado e Drive desconectado” sem aviso redundante. O delta mantém a ausência de painel extra, mas exige aviso persistente; também esclarece “sem pendência” como o estado após leitura/mescla.

## Goals / Non-Goals

**Goals:** resolver um ciclo manual finito, tornar indisponibilidade e pendência observáveis e manter isolamento por conta e geração.

**Non-Goals:** envio ao reconectar isoladamente, renovação automática de consentimento, execução em segundo plano ou repetição automática após erro.

## Decisions

### 1. Separar atenção persistente de confirmação transitória

Derivar o aviso de `phase`, `syncPhase`, `pending`, `queued` e falha de cache. Ordem: erro/conflito; limitação de cache; progresso; desconexão/expiração com informação de pendências; demais pendências; confirmação sem problemas. Quando coexistirem cache indisponível e desconexão/pendência, o texto deve comunicar as condições relevantes, sem esconder a necessidade de sincronizar.

Desconexão deve aparecer inclusive com snapshot `null` ou restaurado, sem concluir que a rede está offline apenas porque não há autorização. `Notice` continua dispensando somente sucesso após três segundos; não usar a duração como remédio para uma classificação incorreta. O botão Sincronizar permanece disponível depois da confirmação.

Alternativa descartada: manter uma segunda conexão/estado de aviso na biblioteca. Duplicaria a origem da verdade e divergiria da página Conexão.

### 2. Representar Sincronizar como um ciclo manual completo

Centralizar a execução do ciclo na sessão e usar o hook como entrada de autorização e bloqueio compartilhado. Os dois botões Sincronizar usam a mesma entrada. `connect()` e `reload()` isolados continuam sendo somente leitura.

Com token válido e sem pendência, Sincronizar relê e mescla; se a leitura criar pendência, continua o envio. Sem token, o hook autoriza por ação explícita, aguarda conta/documento válidos e inicia o mesmo ciclo. Se a conferência mostrar que tudo já está remoto, termina como leitura confirmada sem criar arquivo nem forçar gravação.

Depois da conferência inicial, capturar as intenções pendentes abrangidas pelo clique. Enviá-las em sequência, usando a mesma lógica de mescla/releitura/identidade de operação e removendo apenas intenções confirmadas ou superadas pelo remoto. Usar uma rotina interna de envio unitário para que o ciclo não se agende recursivamente nem libere o bloqueio entre operações. Preservar a identidade semântica da operação caso a mescla gere um novo ID técnico.

Edições iniciadas após o primeiro envio ficam fora do conjunto capturado e continuam pendentes para o próximo clique. Limitar o ciclo às intenções capturadas evita um loop que tentaria acompanhar edições futuras. A UI pode mostrar confirmação parcial com nova pendência, nunca sucesso global indevido.

Alternativas descartadas: chamar `sync()` duas vezes incondicionalmente (pode duplicar leitura e continuar falhando em filas maiores) ou drenar a fila até ficar vazia sem limite (pode incorporar edições posteriores ao clique).

### 3. Interromper sem perder a tentativa

Em falha, conflito, expiração, conta diferente, logout ou troca de geração, interromper o ciclo. A fila e os dados da conta permanecem conforme as regras atuais de cache e logout. Não reautorizar automaticamente no meio do envio. Cliques concorrentes usam `acquireDrive()` e o estado compartilhado de operação; as fases de autorização, leitura e envio bloqueiam acionamentos duplicados.

## Risks / Trade-offs

- [Envio indevido de edição posterior] → capturar o conjunto de intenções antes do envio e testar edição durante confirmação/rebase.
- [Confundir conexão com sincronização] → teste explícito de conectar/reler sem escrita, mesmo quando a mescla cria uma operação.
- [Aviso único esconder outra condição] → testar combinações de desconexão, pendência e falha de cache, verificando informação acessível persistente.
- [Causa adicional no Google real] → os caminhos acima são observados no código, mas não comprovam todos os cliques relatados; validar o fluxo real com o titular após o PR, incluindo popup quando exigido pelo Google.

## Migration Plan

Não há alteração do envelope/cache nesta change. Implementar primeiro em `dev`; integrar depois progresso e tipos da mesma entrega. Atualizar uma vez `package.json`, ambos os campos de versão do lockfile e `.release.json` para as três changes `0.6.0`, sem alterar o histórico de `0.5.6`.

Executar lint, tipos, testes, build/release, validação OpenSpec e cenários de navegador pertinentes. Abrir imediatamente PR `dev` → `main` com `npm ci`, `npm run dev -- --host localhost` e roteiro de teste. Cada fix após entrega incrementa patch de pacote, lockfile e três propostas. Não criar tag antes do merge.

O merge é do titular. O workflow de produção existente valida o commit final, gera artefato, cria tag `v<versão>` e publica no Pages, sem aumentar versão ou criar commits na main. Registrar commit, execução, URL, versão e homologação. Em regressão, corrigir/reverter em `dev` por novo PR com versão aprovada; não mover tags.
