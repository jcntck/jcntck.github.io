# Tasks

## 1. Conferir dependências e versão

- [x] 1.1 Confirmar branch `dev`, alvo conjunto `0.6.0` e implementação prévia de sincronização/progresso, conferindo as três propostas e preservando alterações locais.

## 2. Classificar obras e preservar a identidade na mescla

- [x] 2.1 Adicionar `workType` opcional em obra/marcador, padrão projetado Comics e validação de valores presentes; verificar testes com legado, Novel, incompatibilidade e nenhuma escrita/data nova ao consultar.
- [x] 2.2 Persistir seleção Comics/Novel no formulário e tipo efetivo nas novas exclusões, preservando progresso, UUID, capítulo/data e extras; verificar testes de edição, reclassificação e exclusão.
- [x] 2.3 Ajustar deduplicação para UUID ou tipo+título, incluindo exclusões legadas como Comics; verificar testes de homônimos distintos, repetições no mesmo tipo, empate, renomeação e exclusão sem afetar a adaptação.
- [x] 2.4 Cobrir conectar/reler/enviar, resposta perdida e cache com tipos/progresso/marcadores; verificar preservação de outras seções e documentar identidade e compatibilidade no contrato de armazenamento.

## 3. Retirar o campo de nome da scan

- [x] 3.1 Remover Nome da scan do formulário/campos editáveis, mantendo Link da scan; verificar testes da página e validação de URL sem regressão de cadastro/edição.
- [x] 3.2 Usar hostname nos rótulos visíveis/acessíveis e preservar scanName legado quando a URL se mantém, removendo-o ao trocar/remover a URL; verificar testes do modelo e dos links, sem fetch/HEAD da scan e sem criação de nome em novos registros.
- [x] 3.3 Atualizar a documentação do contrato e roteiro para registrar a retirada do campo e compatibilidade, verificando exemplos de registros antigos e novos.

## 4. Exibir as tags e filtrar por tipo dentro das abas

- [x] 4.1 Acrescentar Todos/Comics/Novel dentro de Em andamento/Concluídas e compor busca/ordem/paginação; verificar testes de `view`/página para combinação de filtros, totais, página/foco ao salvar e navegação sem tráfego Drive.
- [x] 4.2 Exibir tipo no canto inferior esquerdo e capítulo textual no inferior direito, preservando indicadores superiores, progresso junto ao título e movimentos conjuntos da capa; verificar testes dos cards com capítulo numérico, decimal, especial e extenso.
- [x] 4.3 Verificar por Playwright teclado, toque, geometria das tags/ações, capa ausente/falha e temas claro/escuro em desktop/celular/tela estreita e movimento reduzido; registrar capturas de evidência e ausência de sobreposição/rolagem horizontal.
- [x] 4.4 Cobrir no navegador o fluxo completo de Novel/Comics homônimas em abas diferentes, edição de capítulo, exclusão de uma adaptação e confirmação no mesmo clique; atualizar o roteiro da entrega com resultados reais.

## 5. Concluir a entrega conjunta

- [x] 5.1 Participar da atualização única em `dev` de `package.json`, ambos os campos de versão do lockfile e `.release.json` selecionando as três changes `0.6.0`; verificar release, identificação pública e alvos.
- [x] 5.2 Validar a integração pelos checks locais obrigatórios, OpenSpec estrito e navegador pertinente, verificando que os deltas das três changes não se sobrescrevem nem contradizem as abas solicitadas.
- [x] 5.3 Incluir tudo no PR `dev` → `main` imediatamente após implementação/checks, com comandos/URL local e roteiro para testar tags, tipos, abas e campo removido; verificar CI e manter merge exclusivo do titular.
- [x] 5.4 Tratar fixes posteriores com patch incrementado em pacote, lockfile e três propostas no mesmo PR, verificando a seleção de release e os checks pertinentes a cada correção.
- [x] 5.5 Após merge do titular, conferir workflow Prod, tag, pacote/lockfile, alvos e versão pública/SHA, registrar URL/execução e homologação; verificar que produção não cria commits de versão nem move tags.

## 6. Patches de revisão 0.6.1 e 0.6.2

- [x] 6.1 Medir largura da biblioteca e compartilhar colunas entre grid e capacidade múltipla, verificando uma a cinco colunas em testes de paginação e navegador.
- [x] 6.2 Preservar a obra de referência ao redimensionar/recolher menu e foco ao salvar; verificar ausência de perda, duplicação, tráfego Drive e pendências novas ao navegar.
- [x] 6.3 Trocar progresso e tipo do formulário por rádios com legendas e seleção exclusiva, verificando teclado, cadastro/edição e persistência nos testes existentes.
- [x] 6.4 Alinhar pacote, lockfile e três propostas à versão 0.6.2, documentar revisão e validar lint/tipos/testes/build/release/OpenSpec/navegador.
- [x] 6.5 Enviar o patch ao mesmo PR #9, preservar Closes #8 e verificar CI, entregando checklist de validação ao titular.

## Workflow follow-up

- Sincronizar specs e arquivar as três changes somente após a revisão e solicitação de encerramento pelo titular.
