# Template de issue e prompts de trabalho

Preencher os campos entre `<...>` antes de usar. Versão já aprovada na issue deve ser reutilizada; se não houver definição, solicitar ao titular antes de concluir a proposta. Não inferir incremento. As regras completas estão em [AGENTS.md](../../AGENTS.md).

Cada bloco abaixo é independente. Um pedido de planejamento não autoriza implementação; aplicar e arquivar exigem os pedidos correspondentes. Este arquivo não cria uma issue nem inicia a próxima feature.

## 1. Descrição da issue, se ainda precisar criá-la

```markdown
## Feature
<nome e objetivo em uma frase>

**Epic:** <nome/link, quando houver>
**Versão alvo aprovada:** <SemVer e referência da aprovação, ou "pendente">
**Dependências:** <issues anteriores e evidência de homologação, ou "nenhuma">

## Problema e resultado esperado
<situação atual, quem é afetado e resultado observável desejado>

## Fontes
- <pasta de produto, documentos e decisões aprovadas>
- <issues/PRs relacionados>

## Escopo
- <comportamento incluído>

## Fora do escopo
- <comportamento reservado para outra entrega>

## Critérios de aceitação
| ID | Cenário | Resultado esperado |
| --- | --- | --- |
| AC-01 | <ação/contexto> | <resultado verificável> |

## Acompanhamento
**Campo Status:** <Status da issue ou URL do Project e nome do campo>
**Transições:** <opções reais para andamento, revisão e conclusão>
**Fechamento:** <no merge via Closes ou somente após produção/homologação>
**Homologação:** <evidências automáticas e testes manuais esperados>
```

## 2. Prompt de planejamento

```text
Planeje a implementação da issue <URL da issue>.

Use <pasta/documentos de produto> e as decisões da issue como fontes.
Reutilize a versão alvo já aprovada; se não estiver definida, solicite-a
antes de concluir o planejamento. Inspecione o código e as specs vigentes.

Crie ou atualize uma change OpenSpec exclusiva com proposal, design,
specs e tasks. Mapeie os critérios de aceitação para tarefas e verificações;
registre decisões, riscos, dependências e pontos que exigem decisão do titular.

Atualize o campo Status <campo/Project e opções reais> conforme o progresso.
Confirme as mudanças por leitura. Comentários não substituem o campo.
Se faltar ferramenta/permissão, informe cedo e continue o trabalho independente.

Trabalhe em dev e entregue o planejamento por PR para main, referenciando
a issue e informando se reutilizar um PR compatível já aberto.
Esta etapa não deve fechar a issue nem alterar a versão da aplicação.

Neste pedido, somente planeje. Não inicie implementação.
Ao final, informe change/artefatos, PR, verificações, pendências e nível de
reasoning recomendado para aplicar a proposta, com uma justificativa curta.
```

## 3. Prompt de implementação

```text
Aplique a change <nome da change>, referente à issue <URL>, usando a
versão aprovada nos artefatos. Confira as dependências e a homologação
exigida da etapa anterior antes de iniciar.

Trabalhe em dev. Implemente o escopo e os critérios aprovados, execute
os checks pertinentes e registre evidências sem presumir testes manuais.
Atualize o campo Status real; informe qualquer limitação de acesso.

Entregue por PR dev → main, formalmente associado à issue. O fechamento
será <no merge via Closes #N / somente após produção e homologação>.
Explicite o efeito escolhido e confira o vínculo no GitHub.

Após as verificações locais, disponibilize imediatamente o PR e o roteiro
de teste. Acompanhe o CI do SHA atual até terminar. Corrija falhas pertinentes;
fixes da aplicação relatados pelo titular após a entrega incrementam patch
no mesmo PR, conforme AGENTS.md. Ajustes administrativos isolados não incrementam.

Não faça merge nem auto-merge. Não inicie a próxima feature nem arquive
antecipadamente; a revisão e o merge são do titular.
```

## 4. Prompt de publicação e arquivamento

```text
O PR <URL> foi integrado por mim. Aguarde a conclusão do CI de produção
do commit integrado e verifique versão, tag, SHA e site real.

Com o pipeline aprovado, sincronize os deltas nas specs principais e
arquive a change <nome>. Confira artefatos e tarefas com evidências;
registre verificações manuais pendentes sem declará-las realizadas.
Se houver falha, conflito ou decisão material pendente, informe antes
de encerrar, sem forçar publicação ou descartar trabalho.

Atualize relatório, referências de release, links e issue, incluindo seu
campo Status real. Entregue o fechamento por PR documental dev → main,
sem aumentar a aplicação, criar nova tag ou republicar o site.
Acompanhe também o CI desse PR e deixe o merge comigo.

Este pedido autoriza o fechamento administrativo após CI; não declara
testes manuais não relatados nem autoriza iniciar a próxima feature.
Ao final, informe publicação, arquivo, PR documental e pendências reais.
```

## Escolher o fechamento

`Closes #N` na descrição de um PR de implementação para `main` configura fechamento automático da issue no merge. Usar essa opção quando o fluxo do titular permitir encerramento nessa etapa. Se o fechamento precisar aguardar homologação posterior, explicitar a exceção antes de associar; não declarar vínculo formal apenas por escrever `Refs #N`.

Para um pedido exclusivamente documental ou administrativo, preservar a versão da aplicação e seguir os checks correspondentes ao diff completo. Uma tag documental nova só é solicitada quando essa publicação documental também tiver sido autorizada.
