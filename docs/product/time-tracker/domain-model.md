# Time Tracker — modelo conceitual de domínio

**Estado:** conceitos, relações e regras gerais de integridade aprovados; atributos conceituais registrados, detalhes técnicos em refinamento. Este modelo não define tabelas, classes, formatos JSON, schema ou tecnologia de armazenamento.

Referências: [visão de produto](README.md) e [regras de negócio](business-rules.md).

## 1. Conceitos

| Conceito | Responsabilidade | Natureza |
| --- | --- | --- |
| Category | Agrupamento para análise macro | Informação persistida |
| Activity | Identidade reutilizável, características de acompanhamento e ciclo de vida | Informação persistida |
| Schedule | Definição de planejamento eventual ou recorrente e configuração vigente | Informação persistida |
| Schedule Exception | Alteração ou cancelamento de uma ocorrência individual | Informação persistida |
| Occurrence | Ocorrência específica do planejamento derivada de configurações e exceções | Projeção; não exige persistência individual por padrão |
| Time Entry | Registro factual do intervalo real de execução | Informação persistida |
| Analytics | Projeções, agrupamentos e indicadores de relatórios | Calculada a partir dos dados |

A natureza persistida indica necessidade de preservar a informação, não implica uma entidade física independente. Compromissos individuais constituem fatos de planejamento preservados; recorrências são projetadas sem materialização indiscriminada.

## 2. Relações conceituais

```mermaid
erDiagram
    CATEGORY ||--o{ ACTIVITY : agrupa
    ACTIVITY o|--o{ ACTIVITY : origina
    ACTIVITY ||--o{ SCHEDULE : possui
    ACTIVITY ||--o{ TIME_ENTRY : recebe
    SCHEDULE ||--o{ OCCURRENCE : projeta
    OCCURRENCE ||--o{ SCHEDULE_EXCEPTION : recebe
    OCCURRENCE o|--o{ TIME_ENTRY : associa
```

- Uma categoria agrupa várias atividades; cada atividade pertence a uma categoria.
- Uma atividade tem zero ou mais planejamentos, inclusive configurações simultâneas para dias e horários diferentes.
- Uma atividade pode originar outra atividade independente (referência de origem opcional). O relatório pode consolidar a continuidade histórica; nomes iguais não implicam associação.
- Um planejamento gera suas ocorrências, recorrentes ou eventuais. Exceções individuais alteram ou cancelam ocorrências específicas sem modificar toda a série.
- Todo apontamento pertence a uma atividade. O vínculo com uma ocorrência é opcional; múltiplos apontamentos podem se vincular à mesma ocorrência.
- Quando o apontamento não seleciona explicitamente uma ocorrência, o sistema associa a correspondência inequívoca de atividade e contexto. Sem correspondência, trata-se de execução espontânea. Em casos ambíguos, o usuário seleciona uma ocorrência candidata ou registra espontaneamente.

A identidade de uma ocorrência deve ser estável o suficiente para recuperar exceções e vínculos históricos, mesmo sem entidade materializada; mecanismo e cardinalidade física não definidos.

## 3. Informações conceituais derivadas das regras

As informações abaixo não são nomes de colunas nem requisitos de implementação de campos físicos.

| Conceito | Informações necessárias |
| --- | --- |
| Category | Identidade e nome obrigatório, com unicidade conforme BR-064. |
| Activity | Identidade, nome, categoria, critério principal (Duration/Frequency), modalidade (Time Block/Daily Task), característica Fixed/Flexible quando aplicável, estado (Active/Completed), informação temporal necessária para encerrar a projeção sem perder o histórico, referência de origem quando houver. |
| Schedule | Atividade, configuração eventual ou recorrente, dia(s), período de recorrência, horários de início/fim previstos quando Time Block, vigência da configuração. |
| Schedule Exception | Identificação da ocorrência, alteração ou cancelamento individual, nova data/intervalo quando remarcada. |
| Occurrence | Identidade conceitual, atividade, planejamento de origem e data/intervalo previsto vigente, considerando exceções. |
| Time Entry | Identidade, atividade, instante real de início, instante real de término quando finalizado, vínculo opcional à ocorrência. |
| Analytics | Duração derivada, contagem de apontamentos, dias distintos, duração média, distribuição e comparação real/previsão quando aplicável. |

## 4. Diretrizes

- Projetar aquilo que pode ser reconstituído deterministicamente e preservar configurações, fatos e exceções necessários à reconstrução.
- Preservar o histórico das configurações de planejamento (snapshots, vigência ou mecanismo equivalente a refinar).
- Não persistir a duração calculada ou relatórios apenas por conveniência; uma eventual otimização deverá ter motivação técnica.
- Permitir apenas uma atividade ativa e não sobrepor intervalos reais.
- Usar interseção temporal para distribuir duração entre períodos sem dividir fisicamente o apontamento.
- A conclusão de uma atividade encerra a projeção de novas recorrências; o histórico permanece disponível.
- Estados visuais do calendário são projeções funcionais; sua persistência e transições serão refinadas.
- Renomear categorias é permitido; excluir categoria com atividades associadas (incluindo concluídas) não é permitido. Transferir atividade entre categorias reflete nos relatórios históricos.
- Sobreposição de planejamento é permitida com aviso visual; sobreposição de intervalos reais é impedida.
- Modalidade Time Block/Daily Task é imutável após cadastro; Fixed/Flexible é alterável apenas sem planejamentos associados.
- A conclusão exige ausência de apontamento ativo e resolução prévia de compromissos individuais futuros. Nomes seguem as regras de unicidade BR-064.
- Diretriz arquitetural aprovada em [#15](https://github.com/jcntck/jcntck.github.io/issues/15): arquitetura hexagonal com Repository, IndexedDB local-first e documento JSON próprio no Google Drive. O schema, interfaces dos ports e estratégias específicas de sincronização continuam para OpenSpec.

## 5. Pontos abertos

- Limites e validações técnicas de campos cadastrais; tratamento de vínculos sem apontamentos em exclusão.
- Identidade de ocorrências, snapshots, concorrência entre dispositivos, modelo físico e estratégia de sincronização.
- Estrutura física de favoritos (referência à atividade e ordem manual já aprovadas) e entidades próprias das integrações pós-MVP.

Esses pontos permanecem para validação de produto ou refinamento técnico, sem inferir decisões definitivas.

Voltar à [visão do produto](README.md).
