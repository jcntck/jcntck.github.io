## ADDED Requirements

### Requirement: Descobrir módulos disponíveis pela Home
O sistema SHALL apresentar na Home cards dos módulos registrados para descoberta inicial, respeitando a mesma autorização da Sidebar e das rotas. Cada card SHALL usar o nome e destino do módulo registrado. Conexão SHALL continuar disponível na Sidebar sem exigir card na Home.

#### Scenario: Dois módulos pessoais disponíveis
- **WHEN** o usuário com identidade válida abre a Home com Mangás e Time Tracker registrados
- **THEN** encontra um card de cada módulo e consegue abrir o respectivo destino
- **AND** Mangás e Conexão continuam acessíveis pela Sidebar

#### Scenario: Identidade ausente ou inválida
- **WHEN** o usuário abre a Home sem identidade válida, inclusive durante restauração ou após expiração
- **THEN** nenhum card de módulo privado é disponibilizado
- **AND** Início e os controles públicos permanecem utilizáveis

#### Scenario: Módulo indisponível no registro
- **WHEN** a Home é aberta com um módulo ausente do registro
- **THEN** não oferece card ou link para esse módulo
- **AND** se não houver módulos elegíveis apresenta o estado informativo sem destinos indisponíveis
