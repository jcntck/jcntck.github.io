# Architecture Overview

Aplicação documentada: **0.6.2**. Referência do código: `86256b2`. Consulte o [índice](README.md) para escopo e critérios de evidência.

## Propósito e limites

My Hub é uma aplicação pessoal modular. Hoje reúne uma página inicial pública, uma biblioteca de leituras de Comics/Novels e uma página de conexão/diagnóstico do Google Drive. Permite registrar o ponto de leitura, datas, progresso, tipo de obra e links, consultar a coleção local e sincronizá-la por ação do usuário.

O frontend é uma SPA estática em React e TypeScript, construída com Vite e servida pelo GitHub Pages em `https://jcntck.github.io/`. O navegador executa o domínio e integra diretamente Firebase Authentication, Google Identity Services (GIS) e Google Drive. Não há backend próprio implementado. Firebase é usado para identidade; os dados da biblioteca ficam no navegador e em um documento do Drive.

```mermaid
flowchart LR
    Pages["GitHub Pages<br/>HTML, CSS e JavaScript"] --> Browser["My Hub no navegador"]
    Browser --> Auth["Firebase Auth<br/>Login Google"]
    Browser --> GIS["Google Identity Services<br/>Autorização Drive"]
    Browser --> Drive["Google Drive API<br/>my-hub.json"]
    Browser <--> Cache["localStorage<br/>Cache por conta e pendências"]
    Browser --> Images["Servidores externos<br/>Capas e foto de perfil"]
```

## Estrutura e responsabilidades

| Área | Responsabilidade | Implementação |
| --- | --- | --- |
| Entrada | Montar React, `StrictMode` e `HashRouter`. | [main.tsx](../src/main.tsx) |
| Shell | Navegação, política de acesso, tema, página inicial, 404 e versão pública. | [App.tsx](../src/app/App.tsx), [navigation.ts](../src/app/navigation.ts) |
| Sessão compartilhada | Compor autenticação e Drive, distribuir estado e tratar ciclo de vida da aba. | [Hub](../src/shared/session/hub.ts), [HubProvider](../src/shared/session/HubProvider.tsx), [hooks](../src/shared/session/hooks.ts) |
| Autenticação | Estado de login, prazo absoluto e limpeza do estado privado. | [AuthSession](../src/shared/session/auth-session.ts), [adaptador Firebase](../src/integrations/firebase/auth.ts) |
| Autorização e sincronização | Consentimento, identidade da conta Drive, fila, cache, mescla e confirmação. | [useDriveActions](../src/shared/session/useDriveActions.ts), [GIS](../src/integrations/google-drive/identity.ts), [CloudSession](../src/integrations/google-drive/session.ts) |
| Persistência remota | Descobrir, ler, validar, criar/atualizar e reler o documento. | [DriveStorage](../src/integrations/google-drive/drive.ts) |
| Contrato e cache | Envelope JSON, snapshots, operações e persistência local por conta. | [library.ts](../src/shared/storage/library.ts), [cache.ts](../src/shared/storage/cache.ts) |
| Biblioteca | Cadastro/edição/exclusão, validação, mescla por obra e projeções da lista. | [MangasPage](../src/modules/mangas/MangasPage.tsx), [model](../src/modules/mangas/model.ts), [sync](../src/modules/mangas/sync.ts), [view](../src/modules/mangas/view.ts) |
| Conexão | Ações Drive e amostra técnica em `diagnostics.probe`. | [ConnectionPage](../src/features/connection/ConnectionPage.tsx), [DrivePanel](../src/shared/components/DrivePanel.tsx) |

`App` contém o registro padrão de módulos. `HubModule` define `id`, `label`, `path`, `element` e acesso opcional `public | signed-in`, pessoal por padrão. Menu e montagem da rota aplicam a mesma política. Novos consumidores compartilham o `Hub`; não precisam criar outra sessão Drive.

O estado das sessões é publicado com `subscribe`/`getSnapshot` e consumido por `useSyncExternalStore`. Estado de formulário, busca, abas, filtros e paginação pertence à interface. A aplicação não introduz uma biblioteca externa de estado global.

Há um acoplamento importante: `CloudSession` e `DriveStorage` importam `mergeMangas` do módulo de domínio. O armazenamento expõe um contrato genérico, mas a implementação atual conhece a regra específica da biblioteca. As pastas representam organização lógica, sem isolamento de execução ou segurança entre módulos.

## Navegação e apresentação

| URL | Acesso | Função |
| --- | --- | --- |
| `/#/` | Público | Página inicial e entrada. |
| `/#/mangas` | Login verificado | Biblioteca de Comics e Novels. |
| `/#/connection` | Login verificado | Conexão Drive e diagnóstico. |
| Outras rotas | Página de erro | Retorno ao início. |

HashRouter permite acesso direto e refresh sem regras de reescrita no Pages. O build usa base `/`, substituível por `APP_BASE_PATH`. Tema claro/escuro usa `my-hub.theme` no localStorage, separadamente da biblioteca.

A biblioteca filtra uma única coleção por progresso, tipo e busca; ordena pela data de leitura, com desempates por título/ID, e só então pagina. `ResizeObserver` mede a seção para definir uma a cinco colunas. A capacidade é `ceil(12 / colunas) * colunas`: 12 obras em uma a quatro colunas e 15 em cinco. Filtros e navegação são locais; capas dos cards montados usam carregamento lazy.

## Identidade e conexão

O login usa Google via Firebase Auth. O SDK escolhe persistência disponível, preferindo IndexedDB, depois localStorage e finalmente memória. Na restauração, o adaptador solicita renovação/verificação pelo serviço; o controlador confere vínculo Google e prazo de 30 dias desde `authTime`. Falha de rede pode impedir a liberação das rotas pessoais, mesmo com biblioteca em cache. Edição local sem Drive não equivale a login offline garantido.

Drive tem consentimento independente, solicitado por clique via GIS com `drive.file` e `openid`. O access token fica em memória. Antes de consultar arquivos, `CloudSession` compara o `sub` obtido no UserInfo com o identificador Google da identidade Firebase. O UID Firebase e o `permissionId` Drive têm funções distintas e não são usados como equivalentes.

Sair ou trocar o login limpa credenciais Drive e dados visíveis da sessão; os caches por conta permanecem no navegador. Desconectar somente o Drive preserva a cópia local e o login. Nenhuma dessas ações equivale à revogação do consentimento Google.

## Dados e persistência

| Local | Conteúdo | Persistência e limites |
| --- | --- | --- |
| Firebase Auth | Sessão de identidade gerenciada pelo SDK. | Persistência do navegador quando disponível; prazo adicional de 30 dias imposto pelo hub. |
| Memória da aba | Token Drive, controladores, estado visual e formulário não salvo. | Volátil; token Drive não é restaurado após refresh. |
| localStorage | Snapshot, operações pendentes e última sincronização por Google subject. | Chave `my-hub:library:v1:<subject codificado>`; pode falhar, ser apagado ou atingir cota. |
| Google Drive | Envelope JSON com biblioteca e diagnóstico. | Arquivo descoberto por `appProperties.myHubDocument = library-v1`; criação usa o nome `my-hub.json`. |
| Servidores de imagens | Binários das capas e foto de perfil. | A biblioteca guarda URL de capa, sem upload ou cópia dos binários. |

O envelope `schemaVersion: 1` exige `revision`, `diagnostics` e `modules`. Campos compatíveis desconhecidos são preservados. `Snapshot` acrescenta metadados Drive fora do envelope; `Operation` representa a alteração de uma seção. O contrato detalhado está em [storage-contract.md](storage-contract.md).

`modules.mangas` contém `items` e marcadores opcionais `deletedItems`. Uma obra tem UUID, título, capítulo textual, dia civil da leitura e instante técnico de edição; pode conter nome em inglês, progresso, tipo, URL de scan e capa. Ausência de progresso significa Em andamento; ausência de tipo significa Comics. Consultar o legado não materializa padrões nem renova datas. `scanName` legado é preservado enquanto a URL não muda, mas não é mais editável.

Datas têm papéis diferentes: `lastReadOn` é informação do leitor no calendário local; `updatedAt` ordena versões técnicas. A apresentação calcula tempo decorrido sem mudar registros. Exclusões geram marcadores datados; não removem o arquivo completo nem purgam seu histórico de marcadores.

## Ciclo de alteração e sincronização

```mermaid
sequenceDiagram
    actor Reader as Leitor
    participant UI as MangasPage
    participant Cloud as CloudSession
    participant Cache as Cache local
    participant Drive as DriveStorage / Drive API
    Reader->>UI: Salvar leitura ou confirmar exclusão
    UI->>UI: Validar e atualizar seção
    UI->>Cloud: stageSection(modules, mangas, valor, manual)
    Cloud->>Cache: Persistir base e fila por conta
    Cloud-->>UI: Alteração local pendente
    Reader->>UI: Sincronizar
    Note over UI,Cloud: Se necessário, autorizar e conferir a mesma conta antes de enviar
    UI->>Cloud: sync()
    Cloud->>Cloud: Capturar intenções do ciclo
    Cloud->>Drive: save(base, operação)
    Drive->>Drive: Reler remoto, validar e mesclar
    alt Conteúdo precisa de atualização
        Drive->>Drive: PATCH existente ou POST após ausência confirmada
        Drive->>Drive: Reler e comparar documento completo
    else Remoto já contém o resultado
        Note over Drive: Retornar remoto sem nova escrita
    end
    Drive-->>Cloud: Snapshot confirmado ou erro
    Cloud->>Cache: Persistir estado resultante
    Cloud-->>UI: Confirmação, nova pendência ou falha
```

Conectar e reler apenas consultam/mesclam; não enviam. Uma mescla diferente do remoto prepara pendência manual. `Sincronizar` captura um conjunto finito de intenções e pode enviá-las em sequência no mesmo clique; alterações posteriores ficam para outra ação. Uma única sessão serializa as operações locais. O modo automático, disponível para operações não manuais, usa debounce de 750 ms na aba ativa; mangás sempre exige envio manual.

A mescla agrupa por UUID ou tipo efetivo + título normalizado com NFKC, trim, redução de espaços e minúsculas. O registro completo mais recente vence; empate entre registros ativos favorece Drive. Marcador de exclusão vence registro ativo com data igual. Não há mescla independente de campos. Outras seções usam a política por data do envelope; operações antigas sem data mantêm comparação de base/conteúdo.

Documento inválido, schema incompatível, busca incompleta ou múltiplos arquivos candidatos bloqueiam gravação. Falhas mantêm tentativas; reconhecer revisão/valor ou resultado já mesclado evita reenvio após resposta perdida. Erro, conflito e expiração interrompem o ciclo e exigem ação do usuário.

## Construção, operação e validação

Node 22 (`>=22.15.0 <23`), npm, versões diretas fixadas e lockfile versionado compõem o ambiente. `npm run dev` inicia Vite; `npm run build` confere a release e gera `dist/`, versão pública e `version.json` com versão/SHA. Variáveis `VITE_FIREBASE_*` e `VITE_GOOGLE_CLIENT_ID` substituem configurações públicas versionadas; exigem novo build para surtir efeito.

O fluxo da aplicação passa por `dev` → PR → merge pelo titular em `main`. Dev executa instalação pelo lockfile, lint, tipos, testes, build e Playwright. Produção revalida o commit final, gera o artefato, cria/reutiliza a tag somente no mesmo SHA, publica esse artefato e verifica versão, commit e navegação real em desktop/celular emulado. Recuperação manual republica uma tag existente sem movê-la. Veja [ADR-0008](adr/0008-release-pipeline.md) e os [diagramas](c4-diagrams.md).

Esta entrega acrescenta uma classificação prévia do diff: documentação e ferramentas de entrega isoladas não publicam o aplicativo. Metadados documentais alterados solicitam uma tag própria vinculada à versão descrita, com revisão opcional no sufixo. O fluxo está em [documentation-releases.md](documentation-releases.md) e no [ADR-0009](adr/0009-documentation-releases.md).

Vitest cobre domínio, sessão, adaptadores e componentes; scripts de release têm testes Node; Playwright cobre fluxos no navegador. Testes simulados não atestam consentimento Google real, configuração de consoles ou homologação física em aparelho. Evidências de entregas ficam em `docs/releases/`; não há um serviço de telemetria da aplicação implementado no código inspecionado.

## Limites conhecidos

- Releitura seguida de escrita não é transação distribuída. Usar um dispositivo/aba por vez; relógios incorretos afetam a escolha por data.
- Cache não é backup entre dispositivos, não é criptografado pelo hub e não substitui autenticação. Falha de persistência deixa alterações somente na aba.
- Toda a biblioteca é transferida como JSON. Paginação reduz a renderização, mas não o tamanho do documento remoto.
- Capas dependem dos servidores externos; scan é apenas um link e não tem verificação de disponibilidade.
- Não há política definida de backup/restauração de dados, retenção ou purga dos marcadores. Republicar um frontend não restaura o JSON do Drive.
- A arquitetura exige serviços gratuitos conforme a decisão do projeto; plano, cotas, origens autorizadas e regras de GitHub são configurações externas cuja situação atual não foi auditada nesta revisão.
