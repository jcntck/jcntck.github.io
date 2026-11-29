# Design

## Context

Ver [proposal.md](proposal.md). `Manga` e `DeletedManga` têm propriedades extensíveis. `mergeMangas()` agrupa registros por UUID ou título normalizado; sem mudança, uma Novel e sua adaptação ilustrada homônima seriam unidas. A capa reserva topo esquerdo para tempo e topo direito para sincronização. As ações ficam sobrepostas à capa e animam junto com ela. O formulário expõe `scanName` e o card usa esse nome no link acessível.

Depende das abas/progresso de `add-work-status` e do ciclo de sincronização de `fix-drive-sync-experience`; entrega conjunta `0.6.0`. Atualiza os requisitos antigos que restringiam o card a capa/título/tempo/sincronização e exigiam o nome opcional da scan.

## Goals / Non-Goals

**Goals:** classificar obras e exibir ponto de leitura mantendo biblioteca, identidade e exclusões coerentes.

**Non-Goals:** separar mangás e manhwas entre si, criar módulo ou arquivo para Novels, traduzir nomes, descobrir tipo por API ou remover em massa nomes de scan já salvos.

## Decisions

### 1. Acrescentar tipo com compatibilidade de leitura

Usar `workType?: 'comics' | 'novel'` no registro e no marcador de exclusão. Valores presentes são validados. Ausência significa `comics`; o padrão cobre mangás/manhwas da biblioteca atual e pode ser corrigido manualmente. Formulário apresenta Comics/Novel e novos cadastros usam Comics inicialmente. Não persistir padrões nem renovar datas ao ler.

Salvar tipo mantém UUID e demais valores; somente a edição explícita atualiza `updatedAt`. Preservar `readingStatus` introduzido na change anterior. Manter `schemaVersion: 1`, chave `modules.mangas` e rota `/mangas`; ajustar linguagem interna do módulo para “obra” e “biblioteca” onde necessário para não chamar Novel de mangá, sem alterar navegação pública nesta entrega.

Alternativa descartada: listas/seções distintas. Duplicariam regras de cache, mescla e movimento de obras entre tipos.

### 2. Usar UUID ou tipo+título como identidade de mescla

Manter igualdade de UUID para reconhecer renomeação/reclassificação. Para UUIDs diferentes, substituir a chave somente de título por `tipo efetivo + título normalizado`, incluindo marcadores. Duas Comics ou duas Novels homônimas ainda usam a política de mais recente, com empate a favor do Drive. Comics e Novel homônimas de UUIDs distintos ficam separadas.

`removeReading()` inclui o tipo efetivo no novo marcador, para impedir que a remoção de uma Novel afete a Comics homônima. Marcadores antigos sem tipo equivalem a Comics; não adivinhar que eram Novels. Conservar exclusões históricas e campos extras. Aplicar a mesma identidade em conectar, reler e enviar, reutilizando `mergeMangas()`.

Alternativas descartadas: remover deduplicação por título (perderia reconhecimento de importações aprovado na 0.5.6) ou incluir progresso na identidade (concluir uma leitura criaria outra obra).

### 3. Tipos como filtro dentro das abas

Adicionar Todos/Comics/Novel à barra de ferramentas, com Todos inicialmente. A aba Em andamento/Concluídas continua sendo a divisão principal. Compor filtros antes da busca/ordem/paginação e preservar busca, tipo e ordem ao alternar aba. Troca de qualquer filtro reinicia a primeira página. A seleção não é dado de negócio e não gera tráfego Drive.

Salvar abre a aba do progresso da obra, limpa busca conforme o fluxo atual e limpa o tipo somente se necessário para revelar o card. Usar o mesmo cálculo de página/foco da change de progresso.

### 4. Reservar os quatro cantos da capa

Compor badges no mesmo `cover-wrap` animado: tempo superior esquerdo, sincronização superior direito, Comics/Novel inferior esquerdo e `Cap. <lastChapter>` inferior direito. Progresso pessoal fica em texto junto ao título. Usar tokens dos temas, texto além de cor, contraste e fundo legível com capa ausente/escura/clara.

Reservar uma faixa inferior com layout flex/grid e limites de largura; tipo mantém largura de rótulo e capítulo usa o restante. Capítulo continua textual, inclusive `12.5` e `Extra 1`; para valores longos permitir quebra com limite visual e acesso integral por foco/toque, sem depender apenas de tooltip por hover. Não alterar o valor persistido para abreviar a tag. Indicadores não recebem eventos que bloqueiem a capa; o acionador acessível pode descrever o capítulo integral via `aria-describedby`.

Manter ações com área própria e z-index suficiente. Ao revelar ações, as tags permanecem legíveis sem cobrir botões, acompanham o deslocamento da capa e respeitam movimento reduzido. Validar geometria nos breakpoints existentes antes de encerrar a implementação.

Alternativa considerada: capítulo ao lado do título, permitida pelo titular. Escolhido canto inferior da capa para manter título em linha própria e reunir indicadores; só ajustar a apresentação dentro dessa composição durante teste responsivo, sem criar nova informação.

### 5. Remover a entrada de nome da scan sem apagar legado

Remover `scanName` de `Fields`, controles e estado editável do formulário. `Manga` continua aceitando o campo opcional legado. Adaptar `updateReading()` para preservar o nome existente ao salvar outras informações enquanto a URL se mantém; se a URL for removida ou trocada, remover o nome antigo para não associá-lo à origem errada. Novos registros não criam `scanName`.

A identificação visível/acessível dos links usa sempre o hostname, inclusive em `ReadingCard` e no componente `ScanLink` se ainda utilizado. Manter validação de URL, nova aba e ausência de verificação de disponibilidade. Preservar nome legado não significa continuar oferecendo-o como entrada ou rótulo.

Alternativa descartada: apagar todos os nomes ao carregar. Seria migração destrutiva desnecessária para retirar um campo do formulário.

## Risks / Trade-offs

- [Tipo padrão impreciso para Novels antigas] → padrão Comics documentado, seletor permite correção sem mudar UUID.
- [Exclusão cruzada por título] → marcadores tipados e testes de homônimos de tipos diferentes, incluindo legado.
- [Cliente antigo mesclar homônimos de tipos distintos] → testar clientes atualizados e orientar atualizar abas/dispositivos antes de usar os novos tipos; um rollback para algoritmo antigo não é seguro para essa coleção.
- [Tags colidirem no celular ou em hover] → testes de geometria, toque, teclado, temas e capítulo extenso; manter as quatro áreas reservadas.
- [Regressão ao retirar campo editável] → testar preservação de scanName legado, exclusão/troca de URL e round trip dos demais campos.

## Migration Plan

Implementar depois das outras duas changes na mesma `dev`. Não criar migração em massa ou outro arquivo Drive. Expandir testes do modelo, mescla, Drive/cache, filtros/cards e Playwright com dados sintéticos.

Concluir atualização conjunta de pacote/lockfile, três propostas e `.release.json` em `0.6.0`. Executar checks locais e abrir imediatamente PR `dev` → `main`, fornecendo instruções de execução e teste de tags, abas e campo removido. Cada fix posterior incrementa patch e alinha a entrega inteira. O titular faz merge; produção valida o commit final, cria tag e publica no Pages no mesmo workflow, sem modificar a main. Registrar versão pública, tag, commit, execução e homologação.

Em regressão de layout, corrigir em `dev` e entregar por PR. Para regressão de dados, preferir correção compatível com tipos/marcadores; não reativar deduplicação antiga sobre coleções com homônimos de tipos diferentes nem mover tags publicadas.

## Patches 0.6.1 e 0.6.2 — revisão do PR #9

A entrega alvo passa a 0.6.2, incluindo a paginação preparada na 0.6.1 e a troca de selects por rádios, sem publicação intermediária. A biblioteca mede a própria largura com ResizeObserver; cards usam largura mínima de referência de 160 px, gap de 16 px e uma a cinco colunas. O hook fornece o mesmo número ao grid via variável CSS e à capacidade `ceil(12 / colunas) * colunas`. Isso substitui os breakpoints de viewport da lista. Em cinco colunas a capacidade é 15; nas demais é 12. A última página aceita sobra e não duplica conteúdo.

A navegação guarda o índice de referência da obra, em vez de apenas o número de página. Redimensionar recalcula a página desse índice sem atualizar o índice sucessivamente durante animações do menu, evitando deriva. Trocas explícitas de aba/filtro/ordem reiniciam o índice; salvar calcula a posição com a capacidade atual. O observador acompanha a seção sempre montada, inclusive quando a lista está vazia, e é desconectado ao desmontar.

Os campos de progresso/tipo do formulário usam fieldset/legend e rádios nativos com nomes distintos; mantêm valores padrão e validação existentes. O filtro de tipo da barra de busca continua independente. Testar quantidade/ordem em páginas completas e na sobra, redimensionamento em uma a cinco colunas, abertura do menu, foco após salvar, escolhas de rádio por teclado e round trip local/remoto.
