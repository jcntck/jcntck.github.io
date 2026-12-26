# Diagramas C4

Aplicação documentada: **0.6.2**, código de referência `86256b2`. Diagramas usam Mermaid `flowchart` e `classDiagram`, com semântica C4 indicada por nível e legenda. Não dependem de extensões C4 experimentais ou de imagens externas. Setas indicam uso/fluxo; limites de confiança são detalhados na [arquitetura de segurança](security-architecture.md).

## C1 — Contexto do sistema

```mermaid
flowchart TB
    Reader["Pessoa<br/>Leitor e titular da biblioteca"]
    Hub["Sistema: My Hub<br/>Registro e consulta de leituras pessoais"]
    Google["Sistema externo: Google Identity<br/>Login e consentimento OAuth via GIS"]
    Firebase["Sistema externo: Firebase Authentication<br/>Sessão de login Google"]
    Drive["Sistema externo: Google Drive<br/>Documento da biblioteca por conta"]
    Images["Sistemas externos: servidores de imagens<br/>Capas e foto de perfil"]
    Scan["Sistemas externos: sites de scan<br/>Destino escolhido pelo leitor"]
    Reader -->|"Registra, consulta e sincroniza"| Hub
    Hub -->|"Login pelo SDK"| Firebase
    Firebase -->|"Provedor Google"| Google
    Hub -->|"Solicita autorização Drive por clique"| Google
    Hub -->|"Lê e atualiza my-hub.json"| Drive
    Hub -->|"Solicita imagens por URL"| Images
    Reader -->|"Abre link da biblioteca em nova aba"| Scan
```

O sistema é pessoal, mas o frontend é público. A autorização efetiva dos arquivos é responsabilidade do Google Drive; o código do My Hub controla a experiência local e a associação das contas.

## C2 — Contêineres

Aqui, contêiner significa uma unidade de aplicação ou armazenamento, sem relação com Docker. A SPA é a unidade executável do My Hub; os stores do navegador são mostrados separadamente para explicitar persistência. Pages é a hospedagem do pacote, sem lógica de negócio no servidor.

```mermaid
flowchart LR
    Reader["Pessoa: leitor"]
    subgraph MyHub["Limite do My Hub"]
        Static["Conteúdo estático no GitHub Pages<br/>HTML / CSS / JavaScript / version.json"]
        SPA["Aplicação Web no navegador<br/>React + TypeScript + React Router"]
        Cache[("Store do navegador: localStorage<br/>Snapshot, fila por conta e tema")]
        AuthStore[("Store do navegador: persistência Firebase SDK<br/>IndexedDB ou localStorage; fallback em memória")]
    end
    GIS["Google Identity Services<br/>Script e serviço OAuth"]
    Auth["Firebase Authentication<br/>Serviço externo de identidade"]
    Drive[("Google Drive<br/>Arquivo JSON por conta")]
    Images["Hosts externos de imagens"]
    Reader -->|"Usa"| SPA
    Static -->|"Entrega pacote por HTTPS"| SPA
    SPA <-->|"Lê e persiste dados locais"| Cache
    SPA <-->|"SDK gerencia credenciais"| AuthStore
    SPA -->|"Login e revalidação pelo SDK"| Auth
    SPA -->|"Carrega GIS e solicita token"| GIS
    SPA <-->|"REST HTTPS + Bearer; UserInfo antes de arquivos"| Drive
    SPA -->|"Imagens por HTTPS"| Images
```

O endpoint de UserInfo é separado da API de arquivos, embora faça parte da integração Google mostrada acima. O token Drive não é persistido em nenhum store. Login e cache dependem da origem; localhost e Pages não compartilham localStorage ou persistência Auth.

## C3 — Componentes da aplicação Web

```mermaid
flowchart TB
    subgraph BrowserApp["Contêiner: SPA My Hub"]
        Main["main.tsx<br/>React + HashRouter"]
        Shell["App / Shell<br/>Registro HubModule, acesso e navegação"]
        Provider["HubProvider / hooks<br/>Contexto e assinaturas"]
        Hub["Hub<br/>Composição e exclusão de ações Drive simultâneas"]
        Auth["AuthSession<br/>Identidade, prazo e invalidação"]
        Firebase["createFirebaseAuth<br/>Adaptador AuthPort"]
        Reading["MangasPage e componentes<br/>Cadastro, consulta e exclusão"]
        Domain["model / dates / view / sync<br/>Validação, projeção e mergeMangas"]
        Connection["ConnectionPage / DrivePanel<br/>Conexão e diagnostics.probe"]
        Actions["useDriveActions<br/>Entrada comum de conectar/sincronizar"]
        GIS["identity.ts<br/>Carregamento GIS e authorize"]
        Cloud["CloudSession<br/>Fila, ciclo de envio, cache e gerações"]
        Storage["DriveStorage<br/>REST, descoberta e releitura"]
        Contract["library.ts<br/>Envelope, Snapshot, Operation, LibraryStorage"]
        Cache["BrowserLibraryCache<br/>JSON por Google subject"]
    end
    AuthAPI["Firebase Auth / Google"]
    DriveAPI["UserInfo / Drive API"]
    Local[("localStorage")]
    Main --> Shell
    Shell --> Provider
    Shell --> Reading
    Shell --> Connection
    Provider --> Hub
    Hub --> Auth
    Hub --> Cloud
    Auth --> Firebase
    Auth -->|"Limpa sessão privada"| Cloud
    Firebase --> AuthAPI
    Reading --> Domain
    Reading --> Cloud
    Reading --> Actions
    Connection --> Actions
    Connection --> Cloud
    Actions --> GIS
    Actions --> Hub
    Actions --> Cloud
    GIS --> AuthAPI
    Cloud --> Storage
    Cloud --> Cache
    Cloud --> Contract
    Storage --> Contract
    Cloud -->|"Mescla específica de mangás"| Domain
    Storage -->|"Mescla específica de mangás"| Domain
    Storage --> DriveAPI
    Cache --> Local
```

Cada caixa agrupa responsabilidades reais; não implica processo separado. `Hub` fornece uma instância compartilhada de `CloudSession`. O acoplamento da integração com `mergeMangas` é explícito: a implementação de sincronização não é inteiramente independente do domínio.

## C4 — Código do núcleo de sessão e persistência

Recorte das classes e interfaces centrais; atributos e métodos secundários foram omitidos. `AccountStorage` especializa o contrato do documento com identificação da conta. `DriveStorage` satisfaz esse contrato estruturalmente em TypeScript.

```mermaid
classDiagram
    class Hub {
        +AuthSession auth
        +CloudSession cloud
        +acquireDrive() boolean
        +releaseDrive()
    }
    class AuthPort {
        <<interface>>
        +initialize() Promise
        +observe(listener) Function
        +login() Promise
        +logout() Promise
    }
    class AuthSession {
        +start() Promise
        +isValid() boolean
        +refresh() Promise
        +logout() Promise
        +subscribe(listener) Function
        +getSnapshot() AuthState
    }
    class CloudSession {
        +restoreCache()
        +connect(authorize) Promise
        +reload() Promise
        +stageSection(target, key, value, options)
        +sync(manualCycle) Promise
        +disconnect(keepLocal)
        +getSnapshot() State
    }
    class LibraryStorage {
        <<interface>>
        +load() Promise
        +save(base, operation) Promise
    }
    class AccountStorage {
        <<interface>>
        +account() Promise
        +subject() Promise
    }
    class DriveStorage {
        +load() Promise
        +save(base, operation) Promise
        +account() Promise
        +subject() Promise
    }
    class CachePort {
        <<interface>>
        +read(owner) CachedLibrary
        +write(owner, value)
    }
    class BrowserLibraryCache {
        +read(owner) CachedLibrary
        +write(owner, value)
    }
    Hub *-- AuthSession
    Hub *-- CloudSession
    AuthSession --> AuthPort : depende de
    AuthSession --> CloudSession : callback de limpeza via Hub
    CloudSession --> AccountStorage : factory injetável
    AccountStorage --|> LibraryStorage
    DriveStorage ..|> AccountStorage : compatibilidade estrutural
    CloudSession --> CachePort
    BrowserLibraryCache ..|> CachePort
```

Fonte: [hub.ts](../src/shared/session/hub.ts), [auth-session.ts](../src/shared/session/auth-session.ts), [session.ts](../src/integrations/google-drive/session.ts), [drive.ts](../src/integrations/google-drive/drive.ts), [cache.ts](../src/shared/storage/cache.ts) e [library.ts](../src/shared/storage/library.ts).

## Visão complementar — implantação da aplicação

Este diagrama representa publicação da aplicação. Uma revisão exclusivamente documental tem tag própria e não deve percorrer tag/deploy da aplicação.

```mermaid
flowchart LR
    Dev["Branch dev"] --> PR["PR para main"]
    PR --> Checks["Workflow Dev<br/>Origem, npm ci, lint, tipos,<br/>testes, versão, build e Playwright"]
    Checks --> Review["Revisão e merge pelo titular"]
    Review --> Main["Commit final em main"]
    Main --> Validate["Workflow Prod: validate<br/>Revalidar, build e artefato github-pages"]
    Validate --> Tag["Job tag<br/>v&lt;versão&gt; no SHA validado"]
    Validate --> Artifact[("Artefato estático validado")]
    Tag --> Deploy["Job deploy<br/>Ambiente github-pages"]
    Artifact --> Deploy
    Deploy --> Pages["https://jcntck.github.io/"]
    Pages --> Verify["Playwright no site real<br/>Versão, SHA, recursos e navegação"]
    Verify --> Evidence["Evidências de execução<br/>Homologação depende do titular"]
    Recovery["workflow_dispatch<br/>Tag existente para recuperação"] --> Validate
```

Fontes: [Dev](../.github/workflows/dev.yml), [Prod](../.github/workflows/prod.yml), [release.mjs](../scripts/release.mjs) e [tag.mjs](../scripts/tag.mjs). A recuperação verifica ancestralidade em `main` e correspondência de versão; não move tags. A proteção efetiva de `main` e o ambiente são configurações externas, não demonstradas apenas pelo YAML.
