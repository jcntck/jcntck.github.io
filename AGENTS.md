# Regras do projeto

Estas regras se aplicam a todo planejamento, desenvolvimento, documentação e entrega deste repositório.

## Branches e revisão

- Trabalhar sempre na branch `dev`. Conferir a branch antes de editar; se estiver em `main`, mudar para `dev` preservando alterações locais. Se `dev` ainda não existir, criá-la sem descartar trabalho existente.
- Entregar alterações por pull request de `dev` para `main`. Não desenvolver, criar commits ou fazer push direto em `main`, nem contornar sua proteção.
- Pedidos somente de planejamento produzem os artefatos OpenSpec e sua entrega documental por PR; não autorizam iniciar implementação nem alterar a versão da aplicação. Informar os artefatos, a validação e o nível de reasoning recomendado para aplicar a proposta.
- Após implementar o plano inicial e concluir as verificações locais, abrir imediatamente o PR `dev` → `main` e liberar a versão para teste do usuário, apresentando as instruções de execução. Não esperar os comentários de teste para abrir o PR.
- A partir dessa entrega da aplicação para teste com PR aberto, cada correção da aplicação solicitada pelo usuário nesse ciclo é um patch fix: incrementar a versão patch em `package.json`, lockfile e versão alvo da change antes de enviar os novos commits ao mesmo PR. Essa autorização é permanente e não exige nova confirmação de versão. Aguardar a avaliação e corrigir os problemas em `dev`.
- Alterações isoladas de status, vínculo PR–issue, descrição/comentários, planejamento, documentação, governança ou arquivamento não incrementam a aplicação nem iniciam um ciclo de patch. Se o mesmo pedido também corrigir a aplicação, aplicar a regra de patch à entrega da aplicação.
- Antes de criar um PR, conferir se já existe `dev` → `main` aberto. Reutilizá-lo somente quando o escopo for compatível, informando o reaproveitamento e atualizando título/descrição para o diff completo; respeitar a proibição de agrupar versões de produto diferentes sem decisão explícita do titular.
- Nas entregas futuras, o merge pelo GitHub é feito exclusivamente pelo usuário. Não realizar merge, auto-merge ou bypass em seu lugar; CI verde significa pronto para sua revisão, não autorização para integrar.
- Exceção restrita à primeira entrega: o usuário autorizou o agente a integrar o PR #1, publicar `v0.1.0` e republicar a mesma tag para testar recuperação. Essa autorização não se aplica a outros PRs ou versões.
- O repositório é `jcntck/jcntck.github.io`; o Pages é publicado por GitHub Actions na raiz de `https://jcntck.github.io/`, com base `/`.

## Issues, status e vínculos

- Ao iniciar uma issue, consultar descrição, comentários, fontes indicadas, dependências e versão já aprovada. Não pedir novamente uma definição que já conste nessas fontes.
- “Atualizar o status” significa alterar o campo real usado no GitHub: Status da issue ou campo do Project indicado pelo titular. Comentários e alterações no corpo não substituem essa operação. Identificar o campo e suas opções existentes; não inventar estados ou tratar estado aberto/fechado como equivalente a qualquer status.
- Atualizar o campo conforme o trabalho entrar em andamento, for entregue para revisão e for concluído, usando os estados existentes. Conferir o valor por nova leitura e informar separadamente mudanças realizadas pelo agente e mudanças apenas verificadas após ação externa.
- Verificar no início se as ferramentas permitem ler e alterar esse campo. Se faltar capacidade ou autenticação, informar a limitação cedo, continuar o trabalho independente autorizado e registrar a atualização pendente; não prometer uma mudança que não foi feita.
- PRs de implementação devem estar formalmente associados à issue no GitHub. Uma menção ou `Refs #N` não substitui o vínculo de desenvolvimento. Conferir o resultado após associar.
- O padrão para PR de implementação direcionado a `main` é `Closes #N`: a issue será fechada automaticamente no merge realizado pelo titular. Explicitar esse efeito. Se o titular exigir fechamento somente após produção/homologação, respeitar essa exceção e não configurar fechamento antecipado. PRs apenas de planejamento usam referência à issue, sem encerrá-la antes da implementação.
- Fechamento automático da issue, status Done e CI aprovado não comprovam deploy, testes manuais ou homologação. Registrar essas evidências separadamente.

## Versão obrigatória por change

- Cada change OpenSpec deve declarar uma versão alvo SemVer explícita em `proposal.md`, na seção `## Version` (por exemplo, `0.1.0`).
- Solicitar ao usuário a versão de cada change quando ela não tiver sido informada, antes de concluir seu planejamento ou iniciar sua implementação. Não escolher incrementos ou preencher versões provisórias silenciosamente. Se a versão já foi informada pelo usuário, usá-la sem pedir confirmação novamente.
- Após o PR da aplicação ser aberto para teste, cada correção da aplicação apontada pelo usuário incrementa a versão patch atual (por exemplo, `0.2.0` → `0.2.1` → `0.2.2`). Essa regra é uma autorização permanente para o incremento patch dessas correções; não pedir novamente uma versão para cada fix. As alterações administrativas e documentais isoladas seguem a exceção acima.
- Em cada fix, alinhar `package.json`, os campos de versão do lockfile e a versão alvo da change entregue antes de enviar os novos commits ao mesmo PR; manter evidências e referências de entrega coerentes. Só gerar a tag da versão final quando o usuário fizer o merge.
- A versão inicial de uma nova change continua exigindo definição do usuário quando não tiver sido fornecida. Não confundir os fixes de revisão com uma nova change.
- Changes existentes sem versão precisam dessa definição antes de serem consideradas prontas para implementar. Se o usuário preferir definir depois, registrar a pendência; não inventar uma versão.
- A versão da aplicação fica em `package.json`. Na implementação da entrega, atualizar essa versão e os campos de versão correspondentes do lockfile em `dev`, no mesmo PR do trabalho entregue.
- Se o projeto ainda não tiver `package.json`, criá-lo com a versão aprovada durante a inicialização da aplicação; não criar um manifesto incompleto apenas para cumprir uma alteração de planejamento.
- Conferir coerência entre versão alvo da change entregue, `package.json`, lockfile, identificação pública e tag `v<versão>` antes de publicar. Comparar apenas as changes incluídas na entrega atual; propostas futuras podem ter outras versões.
- Versões aprovadas para as etapas atuais: `add-modular-shell` → `0.1.0`; `add-cloud-library` → `0.2.0` (entrega final homologada `0.2.2`); `add-google-sign-in` → `0.3.0`; `add-manga-reading-tracker` → `0.4.0` (patch atual `0.4.6`), conforme revisão do usuário. Não agrupar changes de versões diferentes numa mesma entrega sem decisão explícita do usuário.

## CI/CD

### Entregas exclusivamente documentais

- Concentrar a documentação em `docs/`, com índice em `docs/README.md`.
- Documentação tem tag própria `docs-v<versão-da-aplicação-documentada>`; a primeira é `docs-v0.6.2`, conforme decisão do titular. A tag permite comparar a versão documentada à aplicação e identificar possível defasagem.
- Novas revisões documentais da mesma aplicação usam `-r2`, `-r3` etc., com `revision` inteiro positivo em `docs/release.json`. A revisão 1 não leva sufixo. Incrementar a revisão ao preparar outra entrega documental dessa mesma versão; não mover a tag anterior nem incrementar a aplicação por esse motivo.
- Essas entregas continuam em `dev`, por PR para `main` e merge exclusivo do titular, mas não incrementam `package.json`/lockfile, não criam tag `v<versão>` e não publicam o site.
- Registrar versão documentada, revisão e commit de referência em `docs/release.json`. A alteração desse arquivo solicita a tag documental, criada após o merge pelo workflow. Não antecipar a tag nem mover tags existentes.
- O pipeline classifica o diff completo do push. Documentação, planejamento, seleção de changes e ferramentas de entrega isolados não republicam a aplicação. Alterações de código, pacote, recursos ou caminhos desconhecidos mantêm a validação/publicação da aplicação. Recuperação manual continua sendo publicação explícita da aplicação.
- O check documental confere a versão do código de referência e sinaliza defasagem; uma nova tag documental exige correspondência com a versão atual da aplicação. O fluxo de release da aplicação e as regras de versão de changes de produto permanecem aplicáveis às entregas da aplicação.
- PRs exclusivamente documentais, de governança ou planejamento usam a validação documental e os checks pertinentes de OpenSpec, links, release e diff. Não executar instalação, lint, tipos, testes da aplicação, build ou Playwright sem alteração de aplicação que os justifique. A classificação considera o diff completo do PR, inclusive alterações anteriores nele.
- Templates reutilizáveis de issues e prompts ficam em `docs/templates/`, com link em `docs/README.md`; o modelo de trabalho está em `docs/templates/issue-workflow.md`.

### Entregas da aplicação

- Workflow de desenvolvimento: executar ao abrir, atualizar ou reabrir PR para `main`; verificar origem `dev`, instalação pelo lockfile, lint, tipos, testes, build e coerência da versão da entrega. Não publicar neste workflow.
- Configurar os checks de CI como obrigatórios para merge em `main`.
- Workflow de produção: executar no `push` em `main` resultante do merge; validar o commit final, gerar o artefato, criar automaticamente a tag a partir da versão de `package.json`, publicar esse artefato no Pages e verificar o site real.
- Criar tag e publicar no mesmo workflow de produção, sem depender de uma tag criada pelo `GITHUB_TOKEN` para disparar outro workflow.
- O workflow de produção não aumenta a versão nem cria commits na branch protegida. Tag já existente só pode ser reutilizada quando apontar para o mesmo commit; nunca mover ou sobrescrever tag para acomodar uma entrega.
- Manter permissões restritas aos jobs que precisam delas e impedir publicações concorrentes fora de ordem. Checks reprovados impedem a publicação.
- Permitir reexecução e recuperação de versão identificada sem alterar a origem da release. Publicação automática não substitui homologação pelo usuário.
- Acompanhar os checks até seu término no SHA completo e atual da entrega; um resultado de commit anterior não valida o head atual. Após o merge feito pelo titular, acompanhar também Prod e a verificação do site real, registrando execução e resultado efetivos. CI pendente ou reprovado não deve ser apresentado como aprovado.

## Fechamento e arquivamento OpenSpec

- O pedido explícito de arquivar após o CI autoriza sincronizar os deltas nas specs principais e arquivar a change, sem nova confirmação para essas operações já previstas. Parar para resolver conflitos, falta de decisão material ou pendências que impeçam o fechamento solicitado; não descartar deltas ou inventar conclusão para contornar o problema.
- Para uma entrega da aplicação, concluir o arquivamento somente após conferir o merge feito pelo titular, o CI do commit entregue, Prod, a versão publicada, a tag e seu SHA, e a URL real. Para entregas sem publicação, conferir somente os checks e as evidências pertinentes ao seu escopo.
- Conferir artefatos e tarefas separadamente. Marcar tarefa como concluída somente com evidência do resultado que ela exige. Registrar limitações, verificações manuais não realizadas e dependências externas sem convertê-las em testes aprovados ou homologação presumida.
- Sincronizar as specs preservando requisitos e cenários não alterados; validar o resultado antes de mover a change. Preservar `.openspec.yaml`, corrigir links relativos e atualizar `.release.json` com a referência em `archivedChanges` quando a entrega selecionada for arquivada.
- Atualizar o relatório em `docs/releases/` e a issue com versão, SHA, PR, execuções, URL, resultados e decisão do titular. Validar OpenSpec, coerência de release e links; confirmar que não restou change ativa indevidamente.
- Entregar o fechamento documental em `dev`, por PR para `main`, sem incremento da aplicação, tag adicional ou republicação. Não alterar `docs/release.json` apenas para arquivar uma change; uma release documental própria depende de solicitação específica.
- Autorização para arquivar é autorização de fechamento administrativo; não equivale a relato de testes manuais nem libera automaticamente a próxima feature. A etapa seguinte continua dependendo da homologação explícita exigida pelo projeto.

## Etapas e custo

- Seguir a ordem: `add-modular-shell`, `add-cloud-library`, `add-google-sign-in`, `add-manga-reading-tracker`.
- Iniciar a etapa seguinte somente após publicação, testes em produção e homologação explícita do usuário da etapa anterior.
- Registrar versão, URL, commit, execução, resultados e homologação da entrega sem incluir credenciais ou dados privados.
- O projeto é pessoal e não deve exigir serviços pagos de infraestrutura, banco ou domínio.

- BaaS é autorizado quando limitado ao plano gratuito e suas cotas, sem migração automática para plano pago. Para login, foi aprovado Firebase Auth no Spark; não ativar cobrança.
