## 1. Preparar a implementação autorizada

- [x] 1.1 Conferir branch `dev`, alvo aprovado 1.2.2 e novo pedido para aplicar esta change; verificar `git status`, `proposal.md` e registro de publicação/aceite da 1.1.0, preservando suas pendências reais e arquivos alheios à entrega.
- [x] 1.2 Alinhar `package.json`, campos correspondentes do lockfile e `.release.json` exclusivamente à change atual em `dev`; verificar `npm run check:release` sem criar tag ou alterar a change arquivada da 1.1.0.

## 2. Modelar categorias, atividades e ciclo de vida

- [x] 2.1 Introduzir tipos cadastrais discriminados e validação de nomes novos/alterados com 1–120 pontos de código, normalização de espaços e igualdade atual em `pt-BR`; testar limites, Unicode, nomes legados extensos, equivalência e unicidade por estado/categoria.
- [x] 2.2 Implementar políticas de edição de campos permitidos, modalidade imutável e critério mutável; testar todas as combinações válidas/inválidas e preservação de ID, origem, extras e apontamentos ao mudar nome/categoria/critério.
- [x] 2.3 Acrescentar `completionPeriods` opcional e transições Active/Completed com UTC e origem explícita de nova atividade; testar ciclos repetidos, compatibilidade com `completedAt` da 1.1.0, relógio inválido, unicidade na reativação e preservação de histórico.
- [x] 2.4 Implementar políticas de referências, exclusão e elegibilidade com resumo tipado de dependências; testar categoria com concluídas, apontamentos abertos/finalizados, origem de derivadas, planejamentos históricos, compromisso individual futuro e recorrência somente virtual, sem adicionar tipos de planejamento ao codec.
- [x] 2.5 Documentar tipos, limites, períodos de conclusão e política de exclusão em `docs/time-tracker-storage-contract.md`; verificar exemplos contra fixtures e manter a versão documentada explícita, sem declarar futuras jornadas como disponíveis.

## 3. Integrar comandos e projeção à persistência existente

- [x] 3.1 Proteger `readLocal` e a nova projeção observável por identidade/geração antes e após leituras; testar logout/troca durante Promise pendente, limpeza de listas/rascunhos e independência de APIs físicas no teste de arquitetura.
- [x] 3.2 Implementar casos de uso de categorias e atividades sobre leitura consistente e `commit`, com revisão esperada e erros discriminados; testar todos os comandos, no-op sem outbox, revisão obsoleta e ausência de salvamento parcial em falha local.
- [x] 3.3 Aplicar políticas de transição no caminho de commit e integridade na recepção/reconciliação/resolução, preservando correções históricas; testar bypass de modalidade, origem inválida, categoria excluída com nova associação, duplicação ativa e conclusão concorrente com execução aberta.
- [x] 3.4 Compor fachada no `Hub` e atualizar projeções em leitura, commit, sincronização, resolução e limpeza; testar catálogo após recepção remota, mudança entre abas e nenhuma resposta da conta anterior na nova identidade.
- [x] 3.5 Verificar round-trip de payloads 1.1.0 e de novos campos opcionais por codec/IndexedDB/Drive simulado; testes devem preservar extras, períodos, tombstones, outbox e comportamento de versão/tipo incompatível, sem migrar banco ou recriar documento.
- [x] 3.6 Atualizar a documentação das fronteiras de aplicação e contratos de admissão futura, com links em `docs/README.md`; conferir correspondência com os ports e testes, distinguindo política testada de integração ainda pertencente a #16/#18.

## 4. Disponibilizar gerenciamento privado e responsivo

- [x] 4.1 Integrar páginas e submenus Atividades/Categorias/Sincronização, tabelas com busca, filtros, ações e paginação fixa de 20 registros; verificar renderização, ordenação, bloqueio sem base utilizável e ausência de controles/dados de features futuras em testes de componente.
- [x] 4.2 Implementar criação/renomeação/exclusão de categoria com erros de campo e confirmação; testar cancelar sem escrita, nome equivalente, categoria com atividade concluída e retorno de foco após ação.
- [x] 4.3 Implementar formulário de criação/edição de atividade com labels e ajuda, seleção de critério/modalidade/flexibilidade e impedimentos explicados; testar padrão Daily Task, escolha antes de salvar, modalidade imutável e transferência com colisão.
- [x] 4.4 Implementar confirmação de conclusão/exclusão, reativação e formulário derivado de concluída; testar impedimentos, estado/origem resultantes, nenhum histórico copiado e cancelamentos sem efeito.
- [x] 4.5 Manter armazenamento/conflitos visíveis e distinguir confirmação local de remota; testar Drive desconectado após inicialização, falha local com rascunho preservado, obsolescência, submissão repetida, bloqueio em conflito e recuperação sem cadastro duplicado.
- [x] 4.6 Atualizar expectativas de fundação em `src/app/time-tracker.test.tsx` e componentes afetados; verificar proteção de rota, restauração, logout, Mangás/Conexão e ausência de consentimento automático sem remover garantias ainda vigentes.
- [x] 4.7 Acrescentar roteiro e estados da interface em `docs/releases/1.2.2.md`, com links no índice; conferir que o roteiro usa apenas ações disponíveis e separa testes de contrato de planejamento/apontamento da homologação real.

## 5. Verificar fluxos integrados

- [x] 5.1 Acrescentar Playwright de gerenciamento sobre IndexedDB real e transporte controlado: criar/editar categorias e atividades, duplicações, transferência, concluir/reativar/derivar/excluir; verificar identidades e persistência após refresh sem expor APIs de fixture no bundle.
- [x] 5.2 Verificar edição com Drive indisponível, refresh, reconexão e leitura sequencial em segundo contexto; conferir outbox durável, confirmação remota distinta, nenhum arquivo/registro duplicado e preservação do catálogo.
- [x] 5.3 Exercitar conflito entre dispositivos e mudança em outra aba com formulário aberto; conferir bloqueio de publicação inválida, preservação de versões, rejeição de revisão obsoleta e nenhuma mutação automática destrutiva.
- [x] 5.4 Verificar temas, desktop/celular, teclado, foco, erros anunciados e ausência de overflow com Playwright; registrar evidências sem dados privados e manter fixtures de planejamento fora da aplicação publicada.
- [x] 5.5 Executar em Node 22 instalação por lockfile, lint, tipos, testes, build, suíte de navegador, coerência de release e `openspec validate add-time-tracker-activity-management --strict`; registrar resultados e regressão de Mangás/Conexão no relatório da entrega.

## 6. Entregar para teste e acompanhar publicação

- [x] 6.1 Ao concluir implementação e checks locais, abrir imediatamente PR `dev` → `main` e entregar instruções `npm ci` / `npm run dev -- --host 127.0.0.1`, versão esperada e roteiro real; verificar link do PR e evidências, sem aguardar feedback para abri-lo.
- [x] 6.2 Acompanhar revisão e corrigir problemas relatados no mesmo PR; cada fix da aplicação incrementa patch em pacote, lockfile e alvo, com checks pertinentes e referências de entrega coerentes antes dos novos commits.
- [x] 6.3 Aguardar o merge feito exclusivamente pelo titular e acompanhar produção; conferir mesma versão/SHA em pacote da entrega, tag imutável, workflow e `version.json` de `https://jcntck.github.io/`, sem realizar merge, auto-merge ou criar tag antecipada.
- [x] 6.4 Registrar URL, versão final, commit, execução, resultados e homologação explícita no relatório; distinguir prova real de categorias/atividades entre dispositivos dos contratos futuros e não iniciar a próxima feature sem aceite.

## Workflow follow-up

- Sincronizar deltas e arquivar esta change somente quando solicitado, após os requisitos de revisão/homologação do projeto; conferir que as specs principais preservam os requisitos privados e de armazenamento.
- Retomar em #16/#18 os contratos de planejamento e execução, incluindo projeção nos períodos de conclusão, impedimentos reais e correções históricas, sem atribuir sua homologação à versão 1.2.2.

Fechamento: PR #27 integrado pelo titular, produção 52176285207 aprovada, versão/tag/SHA publicados conferidos. O pedido de arquivamento após o job é o aceite geral registrado em docs/releases/1.2.2.md; não se atribuiu ao agente homologação manual com dados Google privados.
