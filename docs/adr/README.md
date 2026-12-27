# Architecture Decision Records

Os ADRs 0001–0008 são **registros retrospectivos**, consolidados em 2026-12-25 para a aplicação 0.6.2. Neles, o status “Aceita e implementada” descreve decisões já presentes no código e apoiadas pelos designs/regras citados; não representa uma nova rodada de aprovação. Não foi atribuída uma data histórica de decisão onde ela não está comprovada. O ADR-0009 registra a decisão do titular nesta entrega documental.

Alternativas listadas vêm dos registros citados. Consequências e limites descrevem o comportamento observável atual. Não são propostas de serviços ou controles ainda inexistentes.

| ADR | Decisão | Status |
| --- | --- | --- |
| [0001](0001-static-modular-spa.md) | SPA modular estática, React/TypeScript/Vite e rotas hash. | Aceita e implementada |
| [0002](0002-google-drive-storage.md) | Biblioteca em JSON no Drive, com GIS e escopo limitado. | Aceita e implementada |
| [0003](0003-independent-authentication.md) | Firebase Auth persistente, independente da autorização Drive. | Aceita e implementada |
| [0004](0004-shared-session-and-sync.md) | Sessão compartilhada e confirmação explícita de sincronização. | Aceita e implementada |
| [0005](0005-account-scoped-cache.md) | Cache durável por conta com pendências locais. | Aceita e implementada |
| [0006](0006-per-work-merge-and-deletion.md) | Mescla por obra e marcadores de exclusão datados. | Aceita e implementada |
| [0007](0007-compatible-reading-model.md) | Modelo compatível de progresso/tipo em uma única coleção. | Aceita e implementada |
| [0008](0008-release-pipeline.md) | Entrega da aplicação por PR, artefato rastreável e tag imutável. | Aceita e implementada |
| [0009](0009-documentation-releases.md) | Tag documental vinculada à aplicação, sem publicação do site. | Aceita; implementada nesta entrega |

Ao substituir uma decisão, criar um novo ADR, relacionar os dois registros e marcar o anterior como substituído, preservando o contexto histórico. A versão e a publicação dos documentos são tratadas separadamente da release da aplicação.

- [ADR-0010 — Time Tracker local-first](0010-time-tracker-local-first.md): arquitetura da entrega 1.1.0, em revisão.
