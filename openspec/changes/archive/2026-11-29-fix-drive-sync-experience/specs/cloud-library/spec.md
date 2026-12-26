# Spec Delta

## MODIFIED Requirements

### Requirement: Coordenar sincronização com estado compartilhado
O sistema SHALL compartilhar identidade, conexão Drive e sincronização entre shell e consumidores, distinguindo pendência de sucesso remoto. Sincronizar SHALL obter autorização quando necessária, conferir conta e documento e só confirmar sucesso após conclusão remota. Sem pendência após leitura e mescla, SHALL concluir sem criar arquivo ou alteração. Falha de autorização ou leitura MUST impedir envio e preservar pendências não superadas pela política de atualização.

#### Scenario: Preparar e enviar amostra técnica
- **WHEN** o usuário prepara uma amostra e depois escolhe sincronizar
- **THEN** a alteração passa por pendente, envio e confirmação remota, sem confirmar gravação ao apenas preparar
- **AND** a releitura retorna o mesmo identificador, preservando as demais seções

#### Scenario: Sincronizar sem conexão
- **WHEN** o usuário logado solicita Sincronizar sem autorização Drive válida
- **THEN** esse clique inicia a reconexão compartilhada e, se concluída com a mesma conta e documento válido, prossegue com a sincronização solicitada
- **AND** mantém o login e não envia dados antes de conferir conta e documento

#### Scenario: Falha ou divergência
- **WHEN** a sincronização falha ou detecta revisão remota divergente
- **THEN** o estado informa erro ou conflito e mantém a tentativa não superada pela política de atualização até nova ação explícita
- **AND** obras são mescladas pela data individual, preservando títulos exclusivos; uma versão remota mais recente ou empatada da mesma obra é adotada sem declarar enviada uma alteração local superada

#### Scenario: Editar durante envio
- **WHEN** uma nova alteração é preparada enquanto a anterior está sendo enviada
- **THEN** a confirmação da anterior não descarta a nova alteração nem a apresenta como já salva

#### Scenario: Cancelar autorização ou falhar na leitura
- **WHEN** a autorização solicitada por Sincronizar é cancelada, recusada, retorna outra conta ou não permite carregar um documento válido
- **THEN** nenhuma escrita é feita e as pendências locais permanecem recuperáveis
- **AND** a interface distingue falha de autorização/leitura de sincronização confirmada e permite nova tentativa explícita

#### Scenario: Sincronizar sem alterações pendentes
- **WHEN** o usuário solicita Sincronizar e a leitura e mescla não produzem pendências, inclusive após obter nova autorização
- **THEN** a aplicação apresenta o resultado da leitura remota sem criar documento vazio ou nova operação
- **AND** não anuncia gravação de uma alteração que não foi enviada

#### Scenario: Mescla gera pendência durante o clique
- **WHEN** o leitor solicita Sincronizar sem pendência inicial e a leitura identifica obras exclusivas locais
- **THEN** a mescla é enviada e confirmada no mesmo ciclo, sem exigir outro clique
- **AND** apenas Reler ou Conectar continua preservando a união como pendência sem escrita

#### Scenario: Abranger a fila existente sem enviar edições futuras
- **WHEN** há várias operações pendentes ao concluir a conferência inicial e o leitor solicita Sincronizar
- **THEN** o ciclo envia sequencialmente as operações abrangidas e confirma o resultado, sem parar após a primeira
- **AND** edições posteriores ao início do envio ficam recuperáveis como nova pendência sem prolongar indefinidamente o ciclo

### Requirement: Distinguir confirmações temporárias de atenção persistente
Confirmações de conexão, leitura e sincronização sem pendências ou problemas SHALL aparecer em verde por três segundos. Progresso SHALL usar estilo neutro. Desconexão, autorização expirada, pendências, cache indisponível, erros e conflitos SHALL permanecer visíveis enquanto aplicáveis. Nova confirmação SHALL reaparecer e reiniciar seu prazo; renderizações alheias MUST NOT prolongá-lo. Descartar o aviso MUST NOT alterar a fila ou a conexão.

#### Scenario: Concluir e dispensar uma confirmação
- **WHEN** uma operação termina com sucesso sem pendências ou problemas
- **THEN** a confirmação verde desaparece após três segundos e os controles permanecem disponíveis

#### Scenario: Exigir atenção após um sucesso
- **WHEN** uma pendência, falha ou conflito substitui a confirmação
- **THEN** o estado de atenção fica visível e o timer anterior não o remove

#### Scenario: Cache restaurado sem autorização Drive
- **WHEN** o login restaura uma biblioteca válida e o Drive permanece desconectado, com ou sem pendências
- **THEN** um aviso de desconexão permanece visível, inclusive depois de três segundos e ao navegar entre biblioteca e Conexão
- **AND** se houver pendências, a interface comunica também que ainda não foram confirmadas no Drive

#### Scenario: Separar desconexão de falha de rede
- **WHEN** a autorização expira ou uma tentativa de sincronização falha por rede indisponível
- **THEN** a interface mantém a causa correspondente e as pendências visíveis até resolução
- **AND** não apresenta uma confirmação temporária como estado final de atenção
