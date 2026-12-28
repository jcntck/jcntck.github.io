# Spec Delta — time-tracker-scheduling

## Purpose

Permitir organizar atividades reutilizáveis por planejamentos eventuais e recorrentes, projetando ocorrências por período com exceções, referências estáveis e histórico preservado para as demais capacidades do Time Tracker.

## ADDED Requirements

### Requirement: Planejar atividades existentes com características herdadas
O sistema SHALL criar planejamentos somente para atividades existentes, não excluídas e Active. SHALL herdar modalidade e Fixed/Flexible sem permitir redefinição na ocorrência. Uma atividade SHALL admitir múltiplos planejamentos independentes. Daily Task SHALL possuir data sem intervalo ou duração artificial; Time Block SHALL exigir horários de início e fim válidos.

#### Scenario: Criar eventual e múltiplas séries
- **WHEN** o usuário confirma um eventual e duas séries válidas da mesma atividade Active
- **THEN** os três planejamentos mantêm identidades independentes e o mesmo vínculo com a atividade
- **AND** alterar um não modifica os demais nem recria o cadastro

#### Scenario: Herdar e validar modalidade
- **WHEN** é salvo um planejamento de Daily Task ou Time Block
- **THEN** Daily Task não recebe horários nem duração e Time Block exige início e fim em precisão de minuto
- **AND** categoria, critério, modalidade e flexibilidade permanecem características da atividade

#### Scenario: Rejeitar atividade inelegível ou campos incompatíveis
- **WHEN** uma solicitação usa atividade inexistente, excluída ou Completed, ou tenta redefinir modalidade/flexibilidade
- **THEN** a criação é rejeitada sem dados parciais nem pendência de sincronização

### Requirement: Projetar os padrões de recorrência aprovados
O sistema SHALL suportar eventual em data única e recorrências diária, semanal, quinzenal e mensal. Recorrências SHALL exigir data inicial, admitir data final inclusiva e rejeitar final anterior à inicial. Sem final SHALL permanecer abertas e ser expandidas somente na janela solicitada. Anual e padrões personalizados MUST ser rejeitados.

#### Scenario: Eventual e diária
- **WHEN** uma data única ou uma regra diária é consultada numa janela
- **THEN** eventual aparece uma vez e diária aparece em cada data aplicável, incluindo os limites inicial/final quando presentes

#### Scenario: Semanal com dias selecionados
- **WHEN** uma série semanal seleciona segunda e quinta e inicia numa quarta
- **THEN** a primeira ocorrência é a quinta e as seguintes respeitam os dias escolhidos e a vigência
- **AND** nenhum dia anterior à data inicial é incluído

#### Scenario: Validar regras e datas
- **WHEN** são enviados data civil inexistente, dia mensal fora de 1 a 31, seleção semanal/quinzenal vazia, data final anterior à inicial ou padrão anual
- **THEN** a solicitação é rejeitada com erro associado ao campo, sem normalizar silenciosamente para outra data ou regra

### Requirement: Ancorar quinzenal em semanas civis alternadas
A recorrência quinzenal SHALL usar como semana zero a segunda-feira da semana que contém sua data inicial, no fuso da regra. SHALL selecionar os dias da semana configurados nas semanas de diferença par, sem incluir datas anteriores à inicial. Uma remarcação individual MUST NOT alterar a âncora.

#### Scenario: Início no meio da semana
- **WHEN** uma quinzenal inicia na quarta-feira 30/12/2026 com segunda e quinta selecionadas
- **THEN** projeta 31/12/2026, 11/01/2027 e 14/01/2027, sem projetar 28/12/2026 ou a semana intermediária

#### Scenario: Remarcar sem deslocar sequência
- **WHEN** a ocorrência de 31/12/2026 é remarcada para 02/01/2027
- **THEN** mantém sua identidade original e as próximas datas continuam 11/01 e 14/01

### Requirement: Ajustar mensal ao último dia sem perder o dia original
A recorrência mensal SHALL preservar o dia civil configurado. Quando ele não existir em um mês, SHALL projetar o último dia desse mês; no mês seguinte SHALL voltar ao dia configurado quando disponível. O ajuste MUST NOT alterar a configuração nem gerar duas ocorrências no mesmo mês para a mesma regra.

#### Scenario: Dia 31 em ano comum e bissexto
- **WHEN** uma regra do dia 31 é projetada de janeiro a março
- **THEN** em 2027 produz 31/01, 28/02 e 31/03; em 2028 produz 31/01, 29/02 e 31/03

### Requirement: Representar blocos que atravessam meia-noite
O sistema SHALL interpretar fim posterior ao início como mesmo dia e fim anterior como dia seguinte no fuso do planejamento. Início igual ao fim MUST ser inválido. A ocorrência SHALL permanecer um único intervalo absoluto positivo, exibindo explicitamente o término no dia seguinte e permitindo interseção com períodos de consulta.

#### Scenario: Validar os três casos
- **WHEN** o usuário informa 09:00–10:00, 23:00–01:00 ou 09:00–09:00
- **THEN** os dois primeiros produzem intervalos válidos, o segundo indica dia seguinte e o terceiro impede salvamento

#### Scenario: Consultar o dia após o início
- **WHEN** a janela começa à meia-noite durante um bloco 23:00–01:00
- **THEN** a consulta retorna a mesma ocorrência e sua interseção positiva, sem criar uma segunda identidade

### Requirement: Preservar contexto civil e conversão explícita de fuso
Cada planejamento SHALL conservar calendário civil ISO e fuso IANA explícito. Instantes absolutos SHALL usar UTC; Daily Task SHALL manter sua data civil sem duração fictícia. Mudança do fuso do dispositivo MUST NOT reescrever a regra. Conversões ambíguas SHALL escolher o primeiro instante e horários inexistentes SHALL avançar pelo salto do fuso, com indicação do ajuste.

#### Scenario: Abrir em dispositivo com outro fuso
- **WHEN** série de 09:00 em America/Sao_Paulo é aberta em dispositivo configurado em outro fuso
- **THEN** regra e formulário continuam indicando 09:00 e America/Sao_Paulo, com os mesmos instantes UTC projetados sob a mesma base de fusos

#### Scenario: Mudança de horário civil
- **WHEN** regra em America/New_York encontra 02:30 inexistente em 14/03/2027 ou 01:30 repetido em 07/11/2027
- **THEN** a primeira data resolve para 03:30 e a segunda para a primeira ocorrência de 01:30
- **AND** a interface informa o ajuste; se os limites resolvidos não formarem intervalo positivo, sinaliza a ocorrência para correção e não inventa duração

#### Scenario: Daily Task com mudança de fuso
- **WHEN** uma tarefa de 10/01 é consultada em outro fuso
- **THEN** continua tarefa da data 10/01 no fuso de referência, sem ser convertida em compromisso à meia-noite nem ganhar duração prevista

### Requirement: Consultar projeções limitadas com identidade recuperável
O sistema SHALL projetar somente janelas finitas, com limites inclusivo no início e exclusivo no fim. SHALL incluir blocos que intersectam a janela e remarcações que entram nela a partir de outra data. Cada ocorrência SHALL manter identidade por planejamento, configuração de origem e data nominal; remarcação individual MUST NOT alterá-la nem duplicá-la.

#### Scenario: Limites e ocorrência deslocada
- **WHEN** um bloco termina exatamente no início da janela, outro começa exatamente no fim e uma exceção de data externa foi movida para dentro
- **THEN** os dois primeiros são excluídos e a exceção é incluída uma vez
- **AND** a ocorrência movida não reaparece em seu horário original

#### Scenario: Projetar série aberta sem persistir instâncias
- **WHEN** uma série sem data final é consultada repetidamente num mês
- **THEN** retorna identidades equivalentes sem acrescentar registros, operações ou escritas remotas apenas pela consulta

#### Scenario: Recuperar referência após edição de série
- **WHEN** uma referência anterior é consultada depois de editar a regra, cancelar uma ocorrência ou encerrar a série
- **THEN** a configuração e exceção histórica correspondentes continuam recuperáveis, sem recriar nem modificar apontamentos reais

### Requirement: Editar série com escopo e preservação histórica
O sistema SHALL exigir escolha entre somente esta ocorrência, esta e futuras ou todas as planejadas aplicáveis. Edição de série SHALL preservar configurações e exceções passadas e não modificar fatos reais. Os escopos de série SHALL alcançar apenas a parte futura aplicável; mudanças de regra SHALL criar nova configuração, mantendo referências anteriores recuperáveis.

#### Scenario: Somente esta ocorrência
- **WHEN** o usuário confirma remarcação de uma ocorrência
- **THEN** somente essa identidade recebe exceção e as demais datas e configurações permanecem

#### Scenario: Esta e futuras
- **WHEN** o usuário confirma nova configuração a partir de uma ocorrência futura
- **THEN** preserva as ocorrências anteriores ao corte, substitui somente a faixa posterior aplicável e apresenta o corte na confirmação
- **AND** a nova âncora quinzenal ou dia mensal exige revisão explícita no formulário

#### Scenario: Todas as planejadas aplicáveis
- **WHEN** é confirmada edição de toda a série, inclusive após divisões anteriores
- **THEN** a nova regra alcança a faixa futura da série desde a confirmação, sem reescrever o planejamento passado ou mudar planejamentos independentes da mesma atividade

#### Scenario: Preservar exceções e fatos vinculados
- **WHEN** uma edição de série atingiria ocorrência com exceção individual ou apontamento vinculado
- **THEN** a exceção ou referência permanece preservada e é apresentada na revisão, sem migração, descarte ou duplicação silenciosa
- **AND** cancelar a revisão não altera dados

### Requirement: Preservar cancelamentos individuais e encerramento de série
O sistema SHALL permitir cancelar uma ocorrência, um eventual ou a faixa futura de uma série mediante confirmação contextual. Cancelamentos SHALL permanecer consultáveis no histórico e fora da previsão vigente. Uma remarcação SHALL conservar atividade e série. Nenhuma dessas ações SHALL excluir fisicamente o histórico ou cancelar outro planejamento automaticamente.

#### Scenario: Cancelar e reabrir histórico
- **WHEN** uma ocorrência é cancelada e os dados são recarregados
- **THEN** o cancelamento e sua identidade continuam consultáveis no histórico, ausentes da previsão vigente
- **AND** as demais ocorrências seguem a série

#### Scenario: Encerrar uma série
- **WHEN** o usuário confirma encerramento da faixa futura
- **THEN** não há novas projeções virtuais de série nessa faixa e as configurações e exceções anteriores permanecem recuperáveis
- **AND** compromissos individuais preservados ainda futuros são indicados para resolução explícita, sem cancelamento implícito
- **AND** cancelar a confirmação não cria operação

### Requirement: Sinalizar sobreposição planejada sem impedir gravação
O sistema SHALL identificar interseções positivas entre Time Blocks da janela e na prévia da alteração. SHALL mostrar aviso e atividades envolvidas sem bloquear salvamento. Daily Tasks e blocos adjacentes MUST NOT gerar conflito de intervalo. Ações automáticas de realocação, cancelamento e resolução de sobreposição real MUST NOT ser executadas.

#### Scenario: Salvar sobreposição
- **WHEN** dois blocos planejados se sobrepõem, inclusive atravessando dias
- **THEN** o usuário vê aviso acessível e pode confirmar ambos sem deslocamento automático

#### Scenario: Adjacência e janela limitada
- **WHEN** um bloco termina no instante em que outro começa ou há tarefas sem intervalo
- **THEN** não há aviso de sobreposição entre eles
- **AND** a prévia informa seu período de verificação, sem afirmar ausência de conflitos em uma recorrência infinita

### Requirement: Integrar dependências cadastrais e conclusão
O sistema SHALL calcular dependências de planejamento no mesmo estado validado do comando cadastral. Configurações históricas SHALL impedir alteração de Fixed/Flexible e exclusão da atividade. Conclusão SHALL exigir resolução de eventuais ou remarcações individuais futuras não canceladas; recorrências somente virtuais não bloqueiam conclusão.

#### Scenario: Bloquear compromisso individual futuro
- **WHEN** uma atividade possui eventual ou remarcação individual futura ainda aplicável
- **THEN** a conclusão é impedida com indicação do compromisso a resolver, mesmo fora da janela aberta
- **AND** não realiza cancelamento automático

#### Scenario: Encerrar projeção e reativar
- **WHEN** uma atividade sem impedimentos é concluída e posteriormente reativada
- **THEN** o histórico anterior permanece, ocorrências com início durante o período concluído não são projetadas e a reativação permite apenas a continuidade aplicável após esse período
- **AND** não recria ocorrências canceladas, não reinicia âncora nem duplica intervalos

#### Scenario: Preservar dependência histórica
- **WHEN** todos os planejamentos já terminaram ou foram cancelados, mas suas configurações permanecem
- **THEN** a atividade continua protegida contra exclusão e mudança de Fixed/Flexible

### Requirement: Gravar planejamento integralmente com isolamento e compatibilidade
O sistema SHALL gravar configurações, exceções e intenção de sincronização atomicamente na infraestrutura existente. SHALL validar integridade e revisão antes de aceitar mudanças locais ou mesclas, mantendo recuperação e isolamento por conta. Clientes que não entendam o formato SHALL bloquear escrita sem reduzir dados. Consultas e confirmações sem diferença MUST NOT gerar operações.

#### Scenario: Falhar ou confirmar apenas metadados
- **WHEN** há falha local durante edição composta, ou apenas os metadados de sincronização mudam enquanto o formulário está aberto
- **THEN** a falha preserva todo o estado anterior; a mudança só de metadados permite salvar se documento e registros permanecerem iguais
- **AND** alteração real dos registros exige revisão, mantendo o rascunho somente na mesma conta

#### Scenario: Reabrir offline e recuperar no segundo dispositivo
- **WHEN** uma conta válida salva planejamento sem Drive sobre base local inicializada e recarrega
- **THEN** recupera configurações e pendências; após reconexão e confirmação remota, o segundo dispositivo recupera identidades e exceções equivalentes

#### Scenario: Mesclar ou resolver versões incompatíveis
- **WHEN** dispositivos alteram divergentemente o mesmo planejamento ou a união viola referências ou períodos de conclusão
- **THEN** as versões são preservadas e a publicação fica bloqueada até resolução válida, sem escolher pela data do relógio

#### Scenario: Trocar conta ou receber formato desconhecido
- **WHEN** a identidade muda durante uma operação ou o documento contém formato não suportado
- **THEN** nenhum resultado antigo aparece na nova conta e nenhuma cópia reduzida é enviada

### Requirement: Gerenciar planejamentos em página privada acessível
O sistema SHALL oferecer Planejamentos em `/#/time-tracker/schedules`, com consulta de configurações/séries, ocorrências por período, histórico de cancelamentos e formulários acessíveis em desktop/celular. SHALL oferecer filtros e paginação de 20 itens, separar estado local/remoto e confirmar escopo e consequências antes de gravar. Cancelar formulário MUST NOT persistir.

#### Scenario: Gerenciar sem calendário
- **WHEN** o usuário acessa ou recarrega Planejamentos com sessão válida
- **THEN** consulta séries e ocorrências, cria e edita por formulários e pode consultar cancelamentos, sem depender de grade interativa
- **AND** novas operações oferecem apenas atividades Active; históricos mostram o cadastro relacionado mesmo Completed

#### Scenario: Filtrar e paginar
- **WHEN** há 21 resultados compatíveis e o usuário aplica filtro ou muda de página
- **THEN** vê 20 e depois um, com total e limites corretos, e um novo filtro retorna à primeira página

#### Scenario: Utilizar teclado e celular
- **WHEN** o usuário cria, remarca ou cancela usando teclado ou toque
- **THEN** encontra labels, foco visível, mensagens de erro associadas, confirmação contextual e retorno de foco, sem overflow horizontal nos temas claro/escuro

#### Scenario: Base indisponível ou falha remota
- **WHEN** não há base local utilizável ou o Drive falha depois de salvar localmente
- **THEN** a primeira situação orienta abrir Sincronização e bloqueia gravação; a segunda preserva a alteração com indicação de pendência e ação de recuperação
