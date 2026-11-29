# Proposal

## Why

A [issue #8](https://github.com/jcntck/jcntck.github.io/issues/8) relata avisos ausentes e necessidade de dois cliques para sincronizar. O cache desconectado hoje pode ficar sem aviso, e uma mescla produzida pela releitura pode parar antes do envio solicitado.

## Version

`0.6.2`

Incremento minor solicitado pelo titular sobre a versão atual `0.5.6`. Esta change integra a mesma entrega de `add-work-status` e `add-work-types-and-card-details`, todas com alvo `0.6.2`.

## What Changes

- Manter visíveis desconexão, autorização expirada, pendências, erros e limitações de cache enquanto aplicáveis, inclusive após refresh com cache válido.
- Manter confirmações de sucesso verdes por três segundos e progresso neutro.
- Fazer Sincronizar concluir autorização necessária, leitura, mescla, envio das pendências abrangidas pela ação e confirmação remota sem segundo clique.
- Preservar Conectar/Reconectar e Reler como ações de leitura, sem envio implícito, e preservar edições feitas após o início do envio.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `cloud-library`: atenção persistente e conclusão de um ciclo explícito de sincronização, inclusive quando a leitura cria uma pendência.
- `manga-reading`: aviso persistente da biblioteca e sincronização pelo mesmo clique, preservando edição local.

## Impact

Afeta `drive-notice.ts`, `DriveNotice`, `useDriveActions`, `DrivePanel`, `CloudSession` e seus testes de componente, sessão e navegador. Reutiliza login, Drive, cache, fila e infraestrutura gratuitos existentes. Não acrescenta serviços nem credenciais persistidas.

Implementação em `dev`, com as três changes selecionadas em `.release.json` e pacote/lockfile alinhados a `0.6.2`. Após implementação e checks locais, abrir imediatamente PR `dev` → `main` com instruções de teste. Cada fix solicitado depois da entrega incrementa patch e alinha os três alvos. Merge exclusivo do titular; produção valida o merge, cria tag e publica pelo workflow existente. Registrar execução, commit, URL e homologação.

## Patch 0.6.1

Revisão no PR #9: paginação alinhada às colunas medidas da biblioteca, com capacidade arredondada para linhas completas e preservação da obra de referência ao redimensionar. Versão inicial aprovada: 0.6.0; patch preparado: 0.6.1, incorporado à 0.6.2 sem entrega intermediária.

## Patch 0.6.2

Nova revisão no mesmo ciclo: Progresso da leitura e Tipo de obra usam grupos de rádio acessíveis no formulário. Inclui a paginação responsiva preparada na 0.6.1, sem publicação intermediária.
