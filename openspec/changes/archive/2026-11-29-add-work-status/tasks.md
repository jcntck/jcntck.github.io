# Tasks

## 1. Conferir as condições de implementação

- [x] 1.1 Conferir branch `dev`, alvo `0.6.0` nas três propostas e fluxo implementado de `fix-drive-sync-experience`; verificar estado do repositório preservando trabalho local.

## 2. Persistir o progresso pessoal com compatibilidade

- [x] 2.1 Acrescentar `readingStatus` opcional e projeção de ausência como Em andamento, validando valores presentes; verificar testes do modelo para legado, incompatibilidade e ausência de pendência/data nova ao consultar.
- [x] 2.2 Integrar progresso ao formulário e `updateReading()`, iniciando novos registros na aba ativa e preservando UUID/capítulo/data ao concluir ou retomar; verificar testes de cadastro/edição, campos extras e envio exclusivamente manual.
- [x] 2.3 Cobrir cache após refresh e round trip Drive de progresso, inclusive registro remoto vencedor e falha de envio; verificar escolha recuperável sem confirmação falsa e documentar o campo em `docs/storage-contract.md`.

## 3. Navegar entre Em andamento e Concluídas

- [x] 3.1 Implementar duas abas, Em andamento inicialmente, com contagem por progresso, seleção/associação acessíveis e setas/Home/End; verificar testes de componente e teclado, sem aba Todas.
- [x] 3.2 Compor aba, busca, tipo quando disponível, ordem e paginação; verificar testes de `view` para 12 obras por página, página 1 ao trocar aba e ausência de chamadas Drive/novas operações ao navegar.
- [x] 3.3 Fazer salvar abrir a aba/página da obra e mover o foco para ela, limpando busca e filtro impeditivo; verificar conclusão, retomada e cadastro a partir de uma aba vazia em testes da página.
- [x] 3.4 Apresentar o progresso junto ao título e distinguir coleção vazia, aba vazia e busca sem resultado; verificar contagens e foco após exclusão sem regressão nos cards.
- [x] 3.5 Cobrir abas e filtros combinados no Playwright em computador/celular e temas claro/escuro; documentar no roteiro da entrega como concluir, retomar e encontrar a obra após salvar.

## 4. Verificar a entrega conjunta

- [x] 4.1 Participar da atualização única em `dev` de pacote/lockfile e seleção das três changes para `0.6.0`; verificar `npm run check:release` e alvos sincronizados.
- [x] 4.2 Verificar a integração com tipo/card e sincronização pelos checks locais obrigatórios e OpenSpec estrito, registrando os resultados no documento da entrega.
- [x] 4.3 Incluir esta change no PR `dev` → `main` aberto imediatamente após implementação/checks, com instruções locais e roteiro das abas; verificar que os fixes do titular incrementam patch de toda a entrega no mesmo PR e que o merge permanece a cargo dele.
- [x] 4.4 Após merge do titular, conferir execução Prod, tag/versão publicada/SHA/pacote/lockfile/alvos e registrar URL e homologação do progresso e das abas.

## Workflow follow-up

- Sincronizar e arquivar junto das demais changes mediante solicitação do titular após a revisão da entrega.
