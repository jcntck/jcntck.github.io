# Tasks

## 1. Preparar a implementação autorizada

- [x] 1.1 Conferir `git branch --show-current` igual a `dev`, preservar alterações locais e confirmar alvo `0.6.0` nas três propostas; verificar os documentos antes de editar código.
- [x] 1.2 Reproduzir em teste de sessão o caminho Sincronizar sem pendência inicial cuja releitura cria uma mescla; verificar que o teste exige confirmação no mesmo clique e falha no código anterior.

## 2. Manter os estados de atenção visíveis

- [x] 2.1 Ajustar a projeção de avisos para desconexão/expiração com ou sem cache/pendência, incluindo informação de cache indisponível quando coexistente; verificar a matriz em `Notice.test.tsx` sem classificar esses estados como sucesso.
- [x] 2.2 Verificar com relógio simulado que sucesso desaparece em três segundos, atenção continua visível após esse prazo e substituir sucesso cancela seu timer sem remover o aviso novo.
- [x] 2.3 Cobrir refresh e navegação biblioteca/Conexão em teste de navegador, mantendo aviso desconectado e controles disponíveis; documentar a semântica em `docs/storage-contract.md` na implementação.

## 3. Concluir o ciclo de sincronização em um clique

- [x] 3.1 Implementar ciclo manual finito na sessão, capturando as intenções abrangidas após conferência e enviando sequencialmente, inclusive mescla gerada na leitura; verificar testes com token válido, autorização nova, sem pendências e fila com amostra/biblioteca.
- [x] 3.2 Unificar os botões Sincronizar pelo fluxo compartilhado de autorização e bloqueio; verificar com testes do hook/componentes uma autorização por clique e continuidade após autorização, sem exigir navegar a Conexão.
- [x] 3.3 Preservar conectar/reler como somente leitura e manter operações posteriores ao início do envio fora do ciclo capturado; verificar testes de mescla, edição durante envio e ausência de escrita em conectar/reler isolados.
- [x] 3.4 Interromper o ciclo em erro, conflito, autorização recusada/expirada, conta diferente e logout, preservando tentativas aplicáveis; verificar isolamento por geração, recuperação de resposta perdida e ausência de popup/envio concorrente.
- [x] 3.5 Cobrir o clique único em desktop/celular no Playwright com rede simulada, incluindo pendência criada pela leitura, persistência do aviso de falha e confirmação final; atualizar o roteiro de sincronização no documento da entrega.

## 4. Integrar e entregar a versão conjunta

- [x] 4.1 Depois das outras duas changes, atualizar em `dev` `package.json`, os dois campos do lockfile e `.release.json` para selecionar as três propostas em `0.6.0`; verificar `npm run check:release` e coerência dos alvos.
- [x] 4.2 Executar os checks de integração exigidos: lint, tipos, testes, build/release, OpenSpec estrito e navegador; registrar resultados reais e limitações sem repetir suites aprovadas sem motivo.
- [x] 4.3 Abrir imediatamente PR `dev` → `main` após implementação/checks locais, fornecendo `npm ci`, `npm run dev -- --host localhost`, URL local e roteiro de teste; verificar o link do PR e checks obrigatórios sem efetuar merge.
- [x] 4.4 Atender cada fix do titular no mesmo PR com incremento patch em pacote, lockfile e três propostas, evidências coerentes e checks pertinentes; verificar novamente release e CI antes de devolver para revisão.
- [ ] 4.5 Acompanhar o merge realizado pelo titular e a execução Prod; conferir versão pública, pacote, lockfile, três alvos, tag, SHA, URL e execução e registrar homologação explícita sem criar/mover tag manualmente.

## Workflow follow-up

- Sincronizar specs e arquivar as três changes somente quando o titular solicitar o encerramento e os requisitos de revisão estiverem satisfeitos.
