## Why

A issue [#13 — Activity Management](https://github.com/jcntck/jcntck.github.io/issues/13) introduz categorias e atividades reutilizáveis para organizar o tempo e sustentar planejamento, execução e análise. A infraestrutura 1.1.0 já está publicada e arquivada; faltam casos de uso e interface de cadastro, edição e ciclo de vida sobre seus contratos.

Fontes: [visão](../../../../docs/product/time-tracker/README.md), [regras de negócio](../../../../docs/product/time-tracker/business-rules.md), [modelo conceitual](../../../../docs/product/time-tracker/domain-model.md) e [fluxos](../../../../docs/product/time-tracker/user-flows.md), especialmente BR-001–009, BR-021–024, BR-055, BR-057–058, BR-064–067 e UF-01/UF-07. A infraestrutura da issue #15 é dependência desta entrega.

## Version

`1.2.2`

Versão inicial 1.2.0 aprovada pelo titular na issue #13, com patch 1.2.1 pelo ajuste visual e patch 1.2.2 pela corrida entre sincronização e cadastro relatada no CI do PR #27. Pacote, lockfile e seleção da release desta entrega estão alinhados ao alvo 1.2.2.

## What Changes

- Gerenciar categorias: criar, renomear e excluir somente sem atividades associadas, inclusive concluídas.
- Gerenciar atividades: nome, categoria, critério Duration/Frequency, modalidade Time Block/Daily Task, Fixed/Flexible quando aplicável e estado inicial Active.
- Definir nomes obrigatórios com até 120 pontos de código Unicode, normalização de espaços e comparação sem distinção de caixa; impedir categorias equivalentes e atividades ativas equivalentes na mesma categoria.
- Editar nome, categoria e critério preservando identidade e apontamentos. O modelo existente compartilha os mesmos intervalos para Duration/Frequency, permitindo reinterpretação histórica sem conversão de fatos.
- Tornar modalidade imutável; permitir alteração de flexibilidade somente sem planejamentos. Concluir, reativar e criar uma atividade independente a partir de concluída, com origem explícita e preservação dos períodos de conclusão.
- Impedir conclusão com execução aberta ou compromisso individual futuro não resolvido. Impedir exclusão com apontamentos ou outros vínculos que seriam perdidos; não fazer cascata silenciosa.
- Oferecer submenus e páginas privadas próprias de Atividades, Categorias e Sincronização. Cadastros usam tabelas responsivas com filtros, ações por registro e paginação fixa de 20 itens.
- Reutilizar IndexedDB, outbox, documento próprio e sincronização automática da #15. Expor leitura consistente e comandos de aplicação sem acesso físico pela UI, com validação e revisão antes de persistir.
- Preparar e testar contratos para as regras dependentes de planejamento/apontamentos; manter a implementação dessas jornadas nas issues próprias.

Fora do escopo: horários/recorrências (#16), calendário (#17), check-in/out e integração de cadastro espontâneo (#18/#19), favoritos, relatórios (#20), Calendar, hierarquia de categorias, metas, backend e infraestrutura paga. Não inserir dados demonstrativos em produção.

## Capabilities

### New Capabilities

- `time-tracker-activities`: categorias, cadastro e edição de atividades, validações, vínculos e ciclo de vida sobre persistência privada local-first.

### Modified Capabilities

- `time-tracker`: evoluir a apresentação da fundação para disponibilizar o gerenciamento real de categorias e atividades, preservando acesso privado, estado de armazenamento e limites das features futuras.

O contrato `time-tracker-storage` permanece vigente: estender seus consumidores e payloads compatíveis não altera suas garantias de isolamento, durabilidade e reconciliação.

## Impact

Domínio e testes em `src/modules/time-tracker/domain/`; novos casos de uso/ports e projeção observável em `application/`; integração com `TimeTrackerController`, `Hub` e componentes do módulo. Ajustar os testes que hoje esperam ausência de cadastro e acrescentar provas de contrato, componentes e Playwright. Não há novo adapter físico, escopo OAuth, banco ou dependência obrigatória.

Na implementação, atualizar o contrato em `docs/time-tracker-storage-contract.md`, registrar decisões e roteiro em `docs/` com índice em `docs/README.md`, sem solicitar tag documental nesta proposta. A entrega exige `dev`, pacote/lockfile/alvo coerentes, checks e PR imediato `dev` → `main` para teste local; cada fix de revisão da aplicação incrementa patch no mesmo PR. O titular realiza o merge; produção valida o commit final, cria `v<versão-final>` e publica no workflow existente sem gravar commits em `main`. Registrar publicação e homologação antes de iniciar a próxima feature. A entrega deste planejamento contém somente artefatos OpenSpec e não publica a aplicação.
