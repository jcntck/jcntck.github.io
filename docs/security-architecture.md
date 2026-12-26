# Security Architecture

Aplicação documentada: **0.6.2**, código de referência `86256b2`. Este documento descreve controles implementados e limitações observáveis; não constitui auditoria dos consoles dos provedores ou certificação de segurança. Escopo e fontes gerais estão no [índice](README.md).

## Objetivos e ativos

Os controles atuais procuram associar a biblioteca à conta correta, limitar a autorização Drive, evitar persistência manual de tokens Drive e impedir gravações quando documento ou identidade não podem ser conferidos. Os ativos são a sessão de identidade, o access token Drive, a biblioteca, suas operações pendentes e a integridade do pacote publicado.

O frontend e suas configurações públicas podem ser baixados sem login. O controle de rotas é uma proteção da interface; o acesso remoto depende da autorização aplicada pelos serviços Google. Todo código da SPA executa no mesmo contexto de confiança.

## Fronteiras de confiança e fluxo de dados

```mermaid
flowchart TB
    subgraph Delivery["Fronteira: cadeia de entrega GitHub"]
        Repo["Código e dependências fixadas"]
        CI["Actions: validar, empacotar, identificar"]
        Pages["Pages: pacote público"]
        Repo --> CI --> Pages
    end
    subgraph Browser["Fronteira: navegador / origem do My Hub"]
        App["SPA e bibliotecas JavaScript"]
        Memory["Memória<br/>Token Drive e estado da aba"]
        Data["localStorage<br/>Cache JSON por conta"]
        SDK["Persistência Firebase SDK<br/>Credenciais de identidade"]
        App <--> Memory
        App <--> Data
        App <--> SDK
    end
    subgraph Identity["Fronteira: serviços de identidade Google / Firebase"]
        Auth["Login e revalidação Firebase"]
        OAuth["GIS / consentimento OAuth"]
        UserInfo["UserInfo: sub da conta autorizada"]
    end
    Drive["Fronteira: Google Drive<br/>API, permissões e JSON da biblioteca"]
    External["Fronteira: terceiros<br/>Servidores de capas e sites de scan"]
    Pages -->|"HTTPS: código público"| App
    OAuth -->|"Script GIS executa no contexto da página"| App
    App -->|"SDK / HTTPS"| Auth
    App -->|"Clique: drive.file + openid"| OAuth
    App -->|"Bearer por HTTPS; conferir sub"| UserInfo
    App -->|"Bearer por HTTPS; ler / escrever JSON"| Drive
    App -->|"Imagem HTTPS ou navegação explícita da scan"| External
```

O armazenamento local e a memória pertencem à mesma origem JavaScript. Separar caches por conta evita mistura acidental na aplicação, mas não protege contra alguém com acesso ao perfil do navegador, extensões com permissão ou script malicioso executado na origem. O script GIS remoto integra a cadeia de confiança do frontend.

## Autenticação e validade de sessão

1. O SDK Firebase inicializa a persistência antes de restaurar a sessão, tentando IndexedDB, localStorage e memória.
2. `onAuthStateChanged` fornece o candidato. `getIdTokenResult(user, true)` solicita verificação/renovação pelo serviço antes de liberar identidade no hub.
3. O adaptador exige provedor Google; `AuthSession` confere UID, identificador Google e datas válidas.
4. O prazo absoluto é 30 × 24 horas desde `authTime`; renovação do ID token não inicia outro prazo. O cálculo considera também `issuedAt` e é revisto por timer, foco/visibilidade e ações protegidas.
5. Logout, invalidação detectada, troca de conta ou expiração retiram dados privados visíveis e invalidam a sessão Drive. Erro transitório de verificação impede acesso autenticado, com recuperação pela interface.

É uma política do cliente, sem backend próprio que imponha esse prazo. Não oferece garantia contra navegador deliberadamente adulterado. A biblioteca em cache não é prova de identidade e não habilita login offline por si só.

Fonte: [adaptador Firebase](../src/integrations/firebase/auth.ts), [AuthSession](../src/shared/session/auth-session.ts), [HubProvider](../src/shared/session/HubProvider.tsx).

## Autorização Drive e associação da conta

- O login não solicita Drive. GIS pede `drive.file` e `openid` por ação explícita, com `include_granted_scopes: false`, e verifica os escopos concedidos.
- `login_hint` ajuda a selecionar a conta, mas a conferência efetiva compara `UserInfo.sub` com `identity.googleId` antes de `about`, descoberta ou leitura de arquivos.
- UID Firebase, Google subject e `permissionId` Drive não são intercambiáveis. Nome e email não decidem autorização.
- Token expirado, identidade divergente ou falha de conferência bloqueiam a integração. Closures e gerações impedem operações antigas de obter credencial de uma sessão posterior; respostas antigas não são adotadas na sessão nova.
- O token Drive fica em memória e segue no cabeçalho `Authorization: Bearer` para endpoints HTTPS Google fixados no código. O hub não usa refresh token Drive nem backend de renovação.
- Desconectar limpa a autorização local; logout encerra o login do hub. Revogação do consentimento é uma ação separada no gerenciamento da conta Google.

O escopo `drive.file` restringe o acesso aos arquivos autorizados para a aplicação, em vez de solicitar acesso geral ao Drive. A integração não altera permissões nem implementa compartilhamento público. O estado atual das permissões de um arquivo não foi auditado nesta revisão.

Fonte: [GIS](../src/integrations/google-drive/identity.ts), [ações compartilhadas](../src/shared/session/useDriveActions.ts), [CloudSession](../src/integrations/google-drive/session.ts), [DriveStorage](../src/integrations/google-drive/drive.ts).

## Dados em repouso, retenção e exclusão

| Ativo | Local e tratamento atual | Limite |
| --- | --- | --- |
| Configuração Firebase / OAuth | JSON versionado e variáveis públicas incorporadas no build. | Não armazenar client secret, conta de serviço ou chave privada no frontend. |
| Credenciais Firebase | Persistidas exclusivamente pelo SDK, conforme suporte do navegador. | JavaScript confiável é parte da proteção; não duplicar essas credenciais em stores próprios. |
| Access token Drive | Somente memória da sessão. | Pode ser acessível a código que execute na página; refresh exige nova autorização por clique. |
| Snapshot e fila | JSON no localStorage, com chave por Google subject. | Sem criptografia adicional do hub e sem isolamento contra código da mesma origem. Logout não apaga esses caches. |
| Biblioteca remota | JSON no Drive, sujeito à conta/permissões Google. | Sem criptografia ponta a ponta implementada pelo hub. |
| Exclusões | Remoção local e marcador `deletedItems`, sincronizados manualmente. | Marcadores retêm ID, título, data e tipo; exclusão da obra não é purga definitiva. |
| Formulário não salvo | Memória do componente. | Perde-se ao encerrar/recarregar a página. |

O titular confirmou que não há política adicional definida de retenção/exclusão definitiva ou backup. O código não implementa expiração/purga automática do cache ou dos marcadores, nem fluxo de exclusão da conta Firebase e de todos os dados associados. Não há rotina própria de backup/restauração da biblioteca. Esses pontos permanecem **não definidos**; persistência Drive, cache e recuperação de frontend não devem ser apresentados como tal política.

## Validação e integridade do documento

`DriveStorage` descobre o arquivo pela propriedade da aplicação. Busca incompleta, paginação inesperada ou múltiplos candidatos bloqueiam gravação. Ausência só é aceita depois de consulta bem-sucedida; erro de rede/acesso não autoriza criar um substituto. O envelope valida versão e estrutura; a validação do domínio confere registros, UUIDs, datas, enums e URLs. Seção incompatível bloqueia edição/mescla.

Salvar relê o remoto, aplica a operação/mescla e confirma por releitura do documento completo. IDs de operação e comparação de conteúdo permitem reconhecer resultado já persistido. Campos desconhecidos compatíveis e seções de outros módulos são preservados. A validação do envelope é estrutural e não equivale à validação de negócio de todo módulo futuro.

Esses mecanismos reduzem sobrescritas indevidas, mas não oferecem exclusão mútua distribuída, assinatura do documento ou proteção contra um escritor já autorizado. Relógios errados podem selecionar uma edição inadequada. Falhas deixam pendências visíveis; trabalhar em um dispositivo/aba por vez continua sendo a orientação atual.

Fonte: [contrato](../src/shared/storage/library.ts), [adaptador Drive](../src/integrations/google-drive/drive.ts), [modelo](../src/modules/mangas/model.ts), [mescla](../src/modules/mangas/sync.ts).

## Conteúdo externo e navegação

Texto da biblioteca é renderizado por React; não foi encontrado uso de `dangerouslySetInnerHTML` em `src`. Scans aceitam URLs HTTP/HTTPS absolutas sem usuário/senha. Capas exigem HTTPS absoluto sem credenciais. Essas validações recusam esquemas como `javascript:` e `data:`, mas não estabelecem que um destino HTTP/HTTPS é confiável ou não rastreia o leitor.

Capas usam `<img loading="lazy" referrerPolicy="no-referrer">`, sem proxy, token Drive ou leitura de pixels. O servidor de imagem recebe a requisição do navegador e pode observar metadados como IP; a política de cookies permanece a do navegador. Scans abrem por clique em nova aba, com `noopener noreferrer` e `no-referrer`, sem teste automático de disponibilidade. HTTP é permitido para scan e não oferece transporte cifrado para esse destino.

Links do arquivo Drive só aceitam `webViewLink` com origem `https://drive.google.com` e sem credenciais; caso contrário usam URL construída pelo ID codificado. O retorno após login só aceita rota interna registrada, sem esquema, host ou `//`.

Não há política CSP declarada no HTML ou configuração de cabeçalhos de segurança versionada no projeto. O HTML inclui um script inline para restaurar o tema. Cabeçalhos efetivamente enviados pelo serviço de hospedagem não foram inspecionados nesta revisão; não se afirma a presença ou ausência deles em produção.

Fonte: [model.ts](../src/modules/mangas/model.ts), [MangaCover](../src/modules/mangas/MangaCover.tsx), [ReadingCard](../src/modules/mangas/ReadingCard.tsx), [DriveFileLink](../src/shared/components/DriveFileLink.tsx), [App](../src/app/App.tsx), [index.html](../index.html).

## Segurança da entrega

O fluxo exige `dev` e PR para `main`, com merge pelo titular. Dev verifica a origem do PR e executa com `contents: read`. Actions oficiais são fixadas por SHA; dependências diretas são fixadas e instaladas pelo lockfile. Isso torna a origem rastreável, sem garantir ausência de vulnerabilidades nas dependências.

Na publicação da aplicação, produção revalida o commit final. Somente o job de tag recebe `contents: write`; deploy recebe `pages: write` e `id-token: write`, além de leitura. O workflow usa ambiente `github-pages`, um grupo de concorrência e rejeita execução automática obsoleta antes de tag/deploy. Não incrementa versão nem cria commits em `main`. Tag existente só pode ser reutilizada no mesmo SHA.

O mesmo artefato validado é publicado e o navegador confere versão/SHA/navegação no site real. Evidências de execução não contêm dados da biblioteca. O código não implementa telemetria ou trilha de auditoria das edições pessoais. Proteção obrigatória de `main`, regras do ambiente e permissões reais do GitHub dependem de configuração externa; o YAML não comprova sua ativação.

O fluxo documental introduzido nesta entrega classifica o diff antes de publicar: documentação isolada não executa deploy da aplicação. Tags `docs-v<versão>` e suas revisões são criadas em job próprio com `contents: write`, sem permissões Pages, e também não podem ser movidas. Atualizar os metadados solicita a tag; apenas editar uma evidência não a solicita. Veja o [ADR-0009](adr/0009-documentation-releases.md).

Fonte: [Dev](../.github/workflows/dev.yml), [Prod](../.github/workflows/prod.yml), [scripts de release](../scripts/release.mjs), [scripts de tag](../scripts/tag.mjs), [regras](../AGENTS.md).

## Ameaças e limites residuais

| Cenário | Controle implementado | Risco residual |
| --- | --- | --- |
| Conectar Drive de outra conta | Conferência do Google subject antes de consultar arquivos. | Uma credencial ou navegador comprometido está fora desse isolamento funcional. |
| Resposta de sessão anterior | Invalidação por geração e token vinculado à identidade esperada. | Requisição já enviada pode ter sido processada remotamente antes da saída. |
| Acesso ao navegador após logout | UI remove dados privados e token Drive; login exige verificação. | Cache continua legível no perfil do navegador. |
| Script malicioso na origem ou dependência | Renderização textual React, validação de URLs, dependências fixadas e revisão. | Tokens em memória e dados locais compartilham o contexto JavaScript; não há CSP declarada. |
| JSON incompatível ou arquivo ambíguo | Validação e bloqueio sem substituir por arquivo vazio. | Escritor autorizado pode modificar dados válidos; não há autenticidade de documento implementada. |
| Duas sessões gravam simultaneamente | Releitura, mescla por obra e serialização local. | Corrida entre leitura/escrita e dependência do relógio permanecem. |
| Resposta perdida após gravação | Identidade da operação, comparação e nova leitura. | Sem rede não há confirmação imediata do resultado. |
| Imagem ou site externo | HTTPS para capa, redução de referrer e links com isolamento da nova aba. | Host recebe requisição; scan pode usar HTTP ou conteúdo inseguro. |
| Perda de cache/documento | Cache de pendências e cópia remota quando sincronizada. | Sem backup definido; não recupera conteúdo ausente das duas cópias. |
| Pacote ou tag incorretos | Checks, artefato único, tag imutável e verificação real do site. | Regras externas e credenciais de colaboradores exigem proteção fora do código. |

## Verificação e pontos não atestados

As suítes existentes cobrem prazo/identidade, persistência Auth, contas divergentes, tokens/gerações, cache, mescla/exclusão, validação de URLs e fluxos de navegador. Referências: [testes Auth](../src/shared/session/auth-session.test.ts), [testes da sessão Drive](../src/integrations/google-drive/session.test.ts), [testes de cache](../src/integrations/google-drive/cache-session.test.ts), [testes de mescla](../src/modules/mangas/sync.test.ts), [testes do adaptador Drive](../src/integrations/google-drive/drive.test.ts) e [testes de navegador](../tests/browser/).

Não foram verificados nesta revisão: plano/cotas atuais, domínios/origens OAuth, restrições da API key, público do consentimento, permissões reais do documento, regras atuais de proteção do GitHub, cabeçalhos HTTP de produção ou testes de invasão. Guias de configuração são instruções, não evidência de configuração ativa. Consulte as [evidências históricas 0.6.2](releases/0.6.2.md) para a homologação registrada daquela entrega.
