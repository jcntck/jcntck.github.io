# Spec Delta

## MODIFIED Requirements

### Requirement: Mesclar biblioteca por obra
O sistema SHALL mesclar mangás por UUID ou combinação de tipo e título normalizado, preservando obras exclusivas apesar da data global. Repetições SHALL usar o registro completo de maior updatedAt, com empate a favor do Drive. A regra SHALL valer ao conectar, reler e enviar antes de substituir conteúdo local. Dados incompatíveis SHALL bloquear a mescla sem descartar pendências. Outros módulos SHALL ser preservados.

#### Scenario: Bibliotecas divergentes e documento remoto mais recente
- **WHEN** cache contém A e B e Drive contém uma versão mais recente de A e uma obra C, com documento remoto mais recente
- **THEN** a biblioteca mesclada contém A atualizada, B e C
- **AND** conectar mantém a mescla pendente sem gravar; sincronizar grava e confirma a união por releitura

#### Scenario: Título repetido com IDs diferentes
- **WHEN** duas obras do mesmo tipo possuem o mesmo título após normalizar maiúsculas e espaços, com UUIDs diferentes
- **THEN** apenas a versão com updatedAt mais recente é apresentada; em empate prevalece Drive

#### Scenario: Exclusão explícita e cópia antiga
- **WHEN** uma exclusão datada é mesclada com registro anterior da mesma obra
- **THEN** a obra permanece excluída e o marcador é preservado no cache e no Drive
- **AND** ausência em um arquivo sem marcador não apaga obras exclusivas da outra cópia

#### Scenario: Resposta perdida ou fila posterior
- **WHEN** uma gravação mesclada perde a resposta ou há edição posterior em fila
- **THEN** a releitura recupera o resultado confirmado e mantém edições posteriores sem descartar obras independentes ou duplicar títulos

#### Scenario: Manter Novel e Comics com o mesmo título
- **WHEN** bibliotecas local e remota contêm obras de UUIDs diferentes, mesmo título e tipos distintos
- **THEN** ambas são mantidas, mesmo que suas datas coincidam
- **AND** ausência de tipo em registros antigos equivale a Comics para comparação, sem modificar o arquivo ao apenas ler

#### Scenario: Excluir somente a adaptação escolhida
- **WHEN** uma Novel tem exclusão datada e há uma Comics homônima com UUID diferente
- **THEN** o marcador afeta somente a Novel, preservando a Comics
- **AND** marcadores legados sem tipo correspondem a Comics; UUID igual continua reconhecendo a mesma obra após renomear ou reclassificar
