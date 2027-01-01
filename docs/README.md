# Documentação do My Hub

Esta documentação descreve a aplicação **0.6.2**, a partir do código em `86256b2` e das decisões registradas no repositório. Revisão documental: **3**, consolidada em **2026-12-26**. A revisão complementa as decisões de refinamento do Time Tracker, sem alterar a aplicação descrita. A tag documental é independente da tag de publicação da aplicação: `docs-v0.6.2` identifica documentação referente à aplicação `v0.6.2`; revisões seguintes usam `docs-v0.6.2-r2`, `-r3` etc.

| Documento | Conteúdo |
| --- | --- |
| [Architecture Overview](architecture-overview.md) | Estrutura, responsabilidades, dados, execução e limitações atuais. |
| [Diagramas C4](c4-diagrams.md) | Contexto, contêineres, componentes, código e implantação em Mermaid. |
| [ADRs](adr/README.md) | Decisões arquiteturais retrospectivas, com contexto, consequências e fontes. |
| [Security Architecture](security-architecture.md) | Fronteiras de confiança, identidade, dados, controles e riscos residuais. |
| [Versões documentais](documentation-releases.md) | Tags vinculadas à aplicação, conferência de defasagem e fluxo sem deploy. |
| [Contrato de armazenamento](storage-contract.md) | Detalhamento do envelope, cache, operações e compatibilidade histórica. |
| [Configuração Firebase](firebase-setup.md) | Configuração e avaliação manual da autenticação. |
| [Configuração Google Drive](google-drive-setup.md) | Configuração e avaliação manual da autorização e armazenamento. |
| [Evidências da aplicação 0.6.2](releases/0.6.2.md) | Publicação e homologação registradas da versão documentada. |
| [Entrega 1.0.0 — Time Tracker](releases/1.0.0.md) | Publicação, aceite e arquivamento da fundação do módulo. |

## Documentação de produto

Os documentos em `product/` descrevem funcionalidades planejadas e decisões de produto. Não constituem evidência de que essas funcionalidades estejam disponíveis na versão 0.6.2.

| Documento | Conteúdo |
| --- | --- |
| [Time Tracker — visão de produto](product/time-tracker/README.md) | Objetivo, princípios, escopo do MVP e evolução planejada. |
| [Planejamento de Time Analytics — 1.7.0](../openspec/changes/add-time-tracker-analytics/proposal.md) | Issue #20: proposta, design, specs e tarefas com matriz de aceitação; implementação 1.7.0 em revisão. |
| [Time Tracking — 1.5.1 (arquivada)](../openspec/changes/archive/2026-12-30-add-time-tracker-time-tracking/proposal.md) | Change da issue #18: proposta, design, specs e tarefas arquivadas; publicação 1.5.1 conferida, com pendências manuais registradas. |

## Como interpretar estes documentos

A descrição atual usa o código como fonte primária. Propostas e designs arquivados fundamentam as decisões históricas; comportamentos alterados depois são apresentados conforme a implementação 0.6.2. Os guias antigos contêm instruções históricas, como a antiga ausência de fila durável, que não descrevem o cache atual.

Configurações presentes nos arquivos são distintas de configurações efetivamente ativas nos consoles dos provedores. Estes documentos não atestam o estado atual dos consoles Google/Firebase, do plano contratado, das permissões de arquivos ou das regras de proteção do GitHub. Quando não há evidência suficiente, o ponto é identificado como não verificado ou não definido.

O titular confirmou nesta revisão que a escolha do Drive decorre de custo, reaproveitamento da segurança do Google e simplicidade de armazenamento. Não há política adicional de retenção, exclusão definitiva ou backup definida fora do repositório.

## Manutenção

Para preparar uma nova issue ou orientar o trabalho do agente, usar o [template de issue e prompts por etapa](templates/issue-workflow.md). Ele separa planejamento, implementação e arquivamento e explicita status, vínculo com PR e critérios de encerramento.

Ao alterar autenticação, armazenamento, sincronização, implantação ou fronteiras de confiança, revisar os documentos correspondentes e os ADRs afetados. Atualizar a versão da aplicação descrita e a referência do código; comparar a tag `docs-v<versão>` com a versão da aplicação para identificar uma documentação potencialmente defasada. A correspondência de versão é um indicador; não substitui revisar o conteúdo.

ADRs descrevem decisões; mudanças futuras devem registrar a substituição da decisão anterior, preservando o histórico. Uma entrega exclusivamente documental não incrementa a versão da aplicação nem publica o site. Veja o [fluxo documental](documentation-releases.md). As regras operacionais do repositório continuam em [AGENTS.md](../AGENTS.md).

## Contratos das novas entregas

- [Time Analytics — 1.7.0](time-tracker-analytics-contract.md): fórmulas, comparação e leitura privada; [roteiro de teste](releases/1.7.0.md).

- [Revisão de Quick Actions — 1.6.1](releases/1.6.1.md): comandos abaixo do calendário, homologação, produção e fechamento da change.
- [Quick Actions Time Tracker — 1.6.0](time-tracker-quick-actions-contract.md): contexto, favoritas, troca integral, cadastro mínimo e recuperação. [Roteiro/evidências](releases/1.6.0.md).
- [Apontamentos Time Tracker — 1.5.1](time-tracker-tracking-contract.md): execução real, associação, correção/exclusão e recuperação local/remota.
- [Correções de revisão Time Tracker 1.5.1](releases/1.5.1.md): substituição visual da previsão vinculada e estabilidade da rolagem.
- [Entrega Time Tracker 1.5.0](releases/1.5.0.md): roteiro, checks e pendências de revisão/publicação/homologação.
- [Calendário Time Tracker — 1.5.1](time-tracker-calendar-contract.md): interação, fusos, acessibilidade e confirmação do planejamento.
- [Correções de revisão Time Tracker 1.4.1](releases/1.4.1.md): publicação, sete ajustes de layout, evidências, arquivo administrativo e pendências da entrega do PR #30.
- [Entrega Time Tracker 1.4.0](releases/1.4.0.md): roteiro, evidências e estado real da entrega.
- [Planejamentos Time Tracker — 1.3.0](time-tracker-scheduling-contract.md): regras temporais, identidade, histórico e gerenciamento publicados.
- [Entrega Time Tracker 1.3.0](releases/1.3.0.md): publicação, evidências e arquivamento de planejamentos.

- [Armazenamento Time Tracker — 1.3.0](time-tracker-storage-contract.md): contratos publicados de persistência, cadastros e planejamentos, separados da referência histórica 0.6.2.
- [Entrega Time Tracker 1.1.0](releases/1.1.0.md): publicação, arquivamento e verificações reais pendentes.

- [Entrega Time Tracker 1.2.1](releases/1.2.1.md): roteiro de teste de categorias e atividades.

- [Correção Time Tracker 1.2.2](releases/1.2.2.md): concorrência entre confirmação remota e formulário cadastral.
