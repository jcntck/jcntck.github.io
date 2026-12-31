# Time Tracker — visão de produto

**Estado:** produto planejado; visão aprovada em 2026-12-26. Não representa funcionalidade disponível na aplicação 0.6.2.

**Produto:** My Hub · **Epic:** Time Tracker · **Discovery:** [issue #11](https://github.com/jcntck/jcntck.github.io/issues/11).

## Objetivo

Permitir ao usuário planejar sua rotina, registrar a execução real das atividades e compreender a distribuição do seu tempo, utilizando essas informações para tomar decisões e ajustar seu planejamento pessoal.

## User story principal

> Como usuário do My Hub, quero planejar minhas atividades e registrar o tempo dedicado a elas, para compreender como utilizo meu tempo e identificar oportunidades de melhoria na minha rotina.

## Ciclo de utilização

```mermaid
flowchart LR
    Plan["Planejar a rotina"] --> Execute["Executar e apontar"]
    Execute --> Analyze["Analisar tempo e frequência"]
    Analyze --> Adjust["Ajustar o planejamento"]
    Adjust --> Plan
```

## Pilares

- **Planejamento:** organizar atividades recorrentes, eventuais e tarefas diárias.
- **Execução:** registrar o tempo real com o mínimo de interação possível.
- **Análise:** compreender duração, frequência e distribuição do tempo.
- **Adaptabilidade:** alterar o planejamento conforme os imprevistos do cotidiano.

## Princípios

- **Baixa fricção:** minimizar as interações necessárias para registrar a execução.
- **Flexibilidade:** o planejamento deve se adaptar à realidade.
- **Foco exclusivo:** contabilizar a atividade que representa a dedicação principal do usuário, sem apontamentos passivos simultâneos.
- **Reutilização:** preservar a identidade da atividade quando planejada ou executada várias vezes.
- **Análise macro e micro:** analisar o tempo por categoria e por atividade.
- **Privacidade:** módulo privado, com reaproveitamento da autenticação existente.
- **Simplicidade:** acrescentar complexidade somente quando houver necessidade.

## Fora do escopo do produto

- Gestão de projetos ou de metas.
- Medição de atividades passivas simultâneas.
- Controle de progresso de atividades com escopo fechado.
- Monitoramento automático do comportamento do usuário.

## Escopo do MVP

| Versão prevista | Feature | Issue |
| --- | --- | --- |
| 1.0.0 | Module Foundation | [#14](https://github.com/jcntck/jcntck.github.io/issues/14) |
| 1.1.0 | Data Persistence & Synchronization | [#15](https://github.com/jcntck/jcntck.github.io/issues/15) |
| 1.2.0 | Activity Management | [#13](https://github.com/jcntck/jcntck.github.io/issues/13) |
| 1.3.0 | Activity Scheduling | [#16](https://github.com/jcntck/jcntck.github.io/issues/16) |
| 1.4.0 | Calendar Interface | [#17](https://github.com/jcntck/jcntck.github.io/issues/17) |
| 1.5.0 | Time Tracking | [#18](https://github.com/jcntck/jcntck.github.io/issues/18) |
| 1.6.0 | Quick Actions | [#19](https://github.com/jcntck/jcntck.github.io/issues/19) |
| 1.7.0 | Time Analytics — MVP | [#20](https://github.com/jcntck/jcntck.github.io/issues/20) |

O MVP inclui persistência de dados privados no Google Drive (estratégia técnica a definir), categorias e atividades reutilizáveis, planejamento de blocos e tarefas diárias, calendário visual para computador e celular, check-in/out, correção retroativa manual, ações rápidas e análise básica de duração e frequência.

**Conflitos durante o MVP:** se a execução ultrapassar o horário de outra atividade planejada, o usuário reorganiza o planejamento manualmente. Não haverá cancelamento ou realocação automática nesta etapa.

A previsão vigente é a referência para a comparação inicial entre planejamento e execução.

## Evolução pós-MVP

As seguintes capacidades fazem parte da visão de produto, sem versão de entrega aprovada:

- Pending Entries: avisos e tratamento de apontamentos pendentes.
- Schedule Conflict Resolution: resolução assistida de conflitos, incluindo replanejamento em cascata mediante escolha do usuário.
- Google Calendar Integration: sincronização bidirecional de compromissos.
- Evolução de Time Analytics: relatórios avançados.

## Restrições e governança

- Respeitar as restrições de infraestrutura gratuita do My Hub e permitir armazenamento no Google Drive.
- Cada feature tem uma issue e uma change OpenSpec própria, com critérios de aceitação a refinar antes de implementar.
- O Project My Hub concentra planejamento, ordem e status. O campo numérico Order representa a ordem de implementação, não a versão.
- As versões da tabela são previstas; correções no ciclo de homologação seguem as regras do [AGENTS.md](../../../AGENTS.md).
- Cada entrega é testada e homologada individualmente. A próxima implementação depende da homologação anterior.
- As decisões técnicas pertencem aos OpenSpecs e, quando aplicável, aos ADRs. Esta visão não define banco de dados, entidades físicas ou arquitetura definitiva.

## Documentação complementar

- [Quick Actions 1.6.0](../../time-tracker-quick-actions-contract.md): implementação e regras de contexto/favoritas/troca; [revisão e verificações](../../releases/1.6.0.md). Publicação e homologação são registradas separadamente.
Documentos complementares aprovados no discovery; detalhes de implementação permanecem para os refinamentos individuais:

- [business-rules.md](business-rules.md): regras de negócio.
- [domain-model.md](domain-model.md): conceitos e relações do domínio.
- [user-flows.md](user-flows.md): jornadas principais e excepcionais.

Voltar ao [índice da documentação](../../README.md).
