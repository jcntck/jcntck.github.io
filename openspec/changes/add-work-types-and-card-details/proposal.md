# Proposal

## Why

A [issue #8](https://github.com/jcntck/jcntck.github.io/issues/8) pede separação das leituras, refinada pelo titular para uma biblioteca com tags Novel e Comics. Na mesma revisão, o titular pediu capítulo visível no card e remoção do campo de nome da scan que não utiliza.

## Version

`0.6.0`

Incremento minor solicitado pelo titular sobre `0.5.6`, na mesma entrega de `fix-drive-sync-experience` e `add-work-status`.

## What Changes

- Usar somente os tipos Comics (inclui mangás/manhwas) e Novel na biblioteca existente, com seletor no formulário e filtro local Todos/Comics/Novel.
- Exibir tag de tipo no canto inferior esquerdo da capa e tag do último capítulo no inferior direito, mantendo tempo e sincronização nos cantos superiores.
- Mostrar progresso pessoal junto ao título conforme `add-work-status`, com tags legíveis nos dois temas e em celular.
- Aceitar registros antigos sem tipo como Comics sem migração ao carregar; persistir a escolha em edição explícita.
- Distinguir obras/adaptações homônimas de tipos diferentes na mescla e nos marcadores de exclusão, preservando reconhecimento por UUID.
- Remover Nome da scan (opcional) do cadastro/edição; manter Link da scan e usar seu domínio na identificação do link. Preservar dados legados compatíveis sem expor um campo de nome.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `manga-reading`: tipo, filtros, tags do card, capítulo visível, formulário e link da scan.
- `cloud-library`: identidade por tipo e título na mescla de obras e exclusões.

## Impact

Afeta `model.ts`, `sync.ts`, `MangasPage`, `ReadingCard`, estilos, filtros e testes de mescla/navegador. Mantém rota `/mangas`, `modules.mangas`, cache e fila existentes. Não exige download de capas, nova API ou infraestrutura.

Implementar em `dev` após as outras duas changes. A entrega única `0.6.0` seleciona as três em `.release.json` e alinha pacote/lockfile. Abrir imediatamente PR `dev` → `main` após implementação e checks, com instruções de teste; cada fix posterior incrementa patch em pacote, lockfile e três propostas. Merge pelo titular, seguido de validação, tag e Pages no workflow de produção. Registrar evidências e homologação.
