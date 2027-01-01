# time-tracker-calendar — delta de revisão 1.6.1

## MODIFIED Requirements

### Requirement: Manter execução ativa visível fora do período
O calendário SHALL apresentar no painel de ações rápidas abaixo do calendário a atividade em execução, início e duração parcial, mesmo quando o intervalo está fora da janela consultada. SHALL oferecer finalizar/corrigir e acesso aos apontamentos, com comandos rápidos e acesso aos formulários detalhados. Atualização de relógio SHALL somente recalcular a apresentação, sem persistir término, rolar espontaneamente ou iniciar sincronização periódica.

#### Scenario: Navegar enquanto há execução aberta
- **WHEN** o usuário consulta outra semana ou dia enquanto um apontamento permanece aberto
- **THEN** ainda identifica a atividade em andamento e pode finalizá-la sem voltar ao dia do início
- **AND** a grade mostra somente a interseção visível do trecho parcial e não desenha execução futura

#### Scenario: Atravessar fim previsto e retornar à aba
- **WHEN** o relógio ultrapassa o fim previsto ou a aplicação retorna à visibilidade depois de meia-noite
- **THEN** resumo e trecho parcial são recalculados mantendo execução aberta e rótulo Em andamento
- **AND** registros, fila e previsão permanecem iguais; nenhum check-out é inferido

#### Scenario: Operar por toque e teclado em ambos os temas
- **WHEN** o usuário consulta execução curta, título longo ou dia com fatos e planejamento próximos
- **THEN** alcança detalhes e ações por controles nomeados, com foco visível e sem depender apenas de cor, hover ou posição
- **AND** as interações e formulários de planejamento continuam disponíveis, sem lista cronológica extra no calendário
