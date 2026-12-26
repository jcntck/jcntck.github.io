# Versões documentais

A documentação acompanha a versão da aplicação que descreve. Esta entrega solicita **`docs-v0.6.2`**, referente à aplicação **`v0.6.2`**, sem alterar a versão do pacote ou publicar o site. Decisão: [ADR-0009](adr/0009-documentation-releases.md).

## Metadados e defasagem

[release.json](release.json) registra `applicationVersion`, `revision` e `sourceCommit`. O commit identifica o código usado para a descrição; a tag documental, criada após o merge, identifica o commit que contém os documentos. São referências com papéis distintos.

| Aplicação descrita | Revisão documental | Tag |
| --- | --- | --- |
| 0.6.2 | 1 | `docs-v0.6.2` |
| 0.6.2 | 2 | `docs-v0.6.2-r2` |
| 0.6.2 | 3 | `docs-v0.6.2-r3` |

Novas entregas documentais da mesma aplicação incrementam `revision`, sem incrementar a versão da aplicação. Ao documentar outra versão da aplicação, iniciar em revisão 1. Os exemplos das revisões 2/3 indicam a convenção aprovada; não representam tags já criadas.

```sh
node scripts/docs-release.mjs check
```

O comando valida o formato, a ancestralidade do commit de referência e sua versão de `package.json`. Se a aplicação atual tiver outra versão, informa a defasagem; documentação anterior continua válida como registro histórico. A criação de uma nova tag exige correspondência com a versão atual.

Para uma nova versão documentada, revisar os textos/diagramas/ADRs e atualizar `applicationVersion`, `revision`, `sourceCommit` e a identificação nos documentos. Não alterar referências de releases da aplicação já publicadas para acomodar uma revisão documental.

## Fluxo após revisão

```mermaid
flowchart LR
    Dev["Documentos e metadados em dev"] --> PR["PR para main<br/>Checks existentes + validação documental"]
    PR --> Merge["Merge pelo titular"]
    Merge --> Scope["Classificar todo o diff do push"]
    Scope --> Docs["docs/release.json mudou<br/>Validar referência e criar docs-v0.6.2"]
    Scope --> Skip["Sem alteração da aplicação<br/>Pular build/tag/deploy de produção"]
    Docs --> History["Tag imutável no commit dos documentos"]
```

O workflow continua chamado **Prod**, mas agora tem um job inicial `Delivery scope` e um job `Documentation tag`. Em uma entrega exclusivamente documental, `Production validation`, `Release tag` e `Deploy and verify Pages` ficam sem execução. O workflow Dev continua verificando a aplicação no PR, inclusive build local e Playwright; isso não é publicação.

A classificação em [delivery.mjs](../scripts/delivery.mjs) considera o intervalo inteiro `before..after`, inclusive renomeações como remoção/adição. Documentação em `docs/`, Markdown na raiz, planejamento `openspec/`, `.release.json`, workflows e as ferramentas documentais explicitamente listadas não republicam o aplicativo isoladamente. Código, assets, pacote, configurações e outros caminhos exigem o fluxo da aplicação. Isso também permite integrar o arquivamento documental das changes anteriores sem reutilizar a tag da aplicação.

Alterações ordinárias de texto/evidências sem mudança em `docs/release.json` não solicitam outra tag. Alteração de código e de metadados documentais no mesmo push solicita os dois fluxos; a aplicação continua sujeita à sua versão aprovada e validação de release.

## Reexecução e permissões

O job documental tem apenas `contents: write`; não recebe permissões de Pages ou token de identidade para deploy. Ele executa os testes dos scripts documentais e cria a tag com a credencial temporária do workflow. A tag é gerada somente após merge, não durante preparação do PR.

Uma reexecução pode reutilizar `docs-v0.6.2` se apontar para o mesmo commit. Se a tag apontar para outro commit, a execução falha sem movê-la. Revisões futuras precisam de uma nova identidade de tag, preservando o histórico.

A recuperação manual por `workflow_dispatch` permanece uma operação explícita da aplicação, com tag `v<versão>`; não cria tags documentais.
