# Entrega 1 - BD 1 - Reentrega

1) Participantes:
Gabriel Manhas Vieira - 16867240
Adriano Naime Bonin - 16851013
Erick Belleza Spina - 16984999
Lucas de Jesus Carvalho - 15591300

2) Descrição do minimundo (domínio) escolhido:
O dominio escolhido foi o sistema de banco de dados de uma companhia aerea. O sistema deve ser capaz de fazer
o gerenciamento dos voos, passageiros, bagagens, aeroportos e aeronaves, sem levar em conta a parte comercial
de venda para o cliente final. Dessa forma, uma série de eventos ocorrem para a realização da atividade regular de uma companhia.

3) Requisitos funcionais:
- Consultar voos programados para uma data, rota (origem-destino) ou aeroporto
- Consultar partidas e chegadas de um aeroporto
- Verificar disponibilidade/programaçao de uma aeronave
- Modificar aeronave atribuida a uma operação de voo
- Controlar status operacional de um voo
- Registrar horario de decolagem, pouso, embarque
- Consultar passageiros, assentos e ocupação de um voo
- Cancelar voo
- Colocar/Liberar aeronave em manutenção/operação
- Consultar histórico/planejamento de uma aeronave
- Consultar passageiros de um voo
- Consultar historico de voos de um passageiro
- Realizar check in de um passageiro (incluindo atribuição de assento)
- Registrar despacho de bagagem (emitindo etiqueta e comprovação de despacho)
- Consultar ocupação em voos, agrupados por rota e/ou por modelo de aeronave usada, em um intervalo de datas
- Gerar ranking dos X aeroportos com maior número de voos atrasados (acima de Y minutos) e/ou cancelados, em um intervalo de datas
- Encontrar a média de tempo de manutenção (em dias) por tipo de aeronave
- Identificar aeronaves que excedam a média de dias de manutenção no último ano


# Entrega 2

### Enunciado
Uma companhia aérea deseja construir um sistema para armazenamento e gerenciamento de informações relacionadas às suas operações. Cada aeroporto possui um código ICAO único, além de nome, cidade, país, latitude, longitude e altitude. Um voo possui um código de identificação único, horários estimados e efetivos de partida e chegada e observações. Cada voo possui exatamente um aeroporto de origem e um aeroporto de destino, enquanto um aeroporto pode ser origem ou destino de vários voos.

A companhia possui aeronaves, sendo que cada aeronave possui um código de identificação único, ano de fabricação e observações. Cada aeronave pertence a um modelo de aeronave, que possui um código de identificação único, fabricante, modelo, quantidade de assentos, capacidade de carga e autonomia em quilômetros. Um modelo pode estar associado a várias aeronaves. Uma aeronave pode realizar vários voos, sendo que cada voo é realizado por uma única aeronave.

Para cada aeronave devem ser registrados seus estados ao longo do tempo. Cada registro de status possui um código de identificação único, o status da aeronave e a data e hora em que esse status foi registrado. Uma aeronave pode possuir vários registros de status, enquanto cada registro de status pertence a uma única aeronave. Também devem ser registradas as manutenções realizadas nas aeronaves. Cada manutenção possui um código de identificação único, data de início, data de fim, tipo de manutenção, descrição e duração em dias. Uma aeronave pode passar por várias manutenções, enquanto cada manutenção está associada a uma única aeronave.

Para cada voo devem ser registrados seus diferentes estados ao longo do tempo. Cada registro de status de voo possui um código de identificação único, status, data e hora e uma descrição. Um voo pode possuir vários registros de status, sendo que cada registro de status está associado a um único voo.

O sistema também deve armazenar informações dos passageiros. Cada passageiro possui um código de identificação único, nome, CPF, data de nascimento e nacionalidade. Um passageiro pode embarcar em vários voos, e um voo pode possuir vários passageiros. Para cada embarque devem ser registrados o assento atribuído, a data e hora do check-in e o status do embarque.

Os passageiros também podem despachar bagagens. Cada bagagem possui uma etiqueta de identificação única, peso, status e data e hora de registro. Um passageiro pode despachar várias bagagens, enquanto cada bagagem está associada a um único passageiro.

### Requisitos de dados

```
aeroportos
    cod_ICAO: CHAR(4), chave primária, obrigatório, código ICAO único
    nome: VARCHAR(100), obrigatório
    cidade: VARCHAR(100), obrigatório
    pais: VARCHAR(100), obrigatório
    latitude: DECIMAL(9,6), obrigatório
    longitude: DECIMAL(9,6), obrigatório
    altitude: INT, opcional

modelo_aeronave
    cod_modelo_aeronave: INT, chave primária, obrigatório
    fabricante: VARCHAR(100), obrigatório
    modelo: VARCHAR(100), obrigatório
    qtd_assentos: INT, obrigatório, maior que 0
    capacidade_carga: DECIMAL(10,2), obrigatório, maior ou igual a 0
    autonomia_km: INT, obrigatório, maior que 0

aeronaves
    cod_aeronave: INT, chave primária, obrigatório
    cod_modelo_aeronave: INT, chave estrangeira para modelo_aeronave, obrigatório
    ano_fabricacao: INT, obrigatório
    observacoes: VARCHAR(500), opcional

status_aeronave
    cod_status_aeronave: INT, chave primária, obrigatório
    cod_aeronave: INT, chave estrangeira para aeronaves, obrigatório
    status: VARCHAR(20), obrigatório
        valores permitidos: em_operacao, em_manutencao, indisponivel, fora_de_servico
    datahora: DATETIME, obrigatório

manutencao_aeronave
    cod_manutencao: INT, chave primária, obrigatório
    cod_aeronave: INT, chave estrangeira para aeronaves, obrigatório
    data_inicio: DATETIME, obrigatório
    data_fim: DATETIME, opcional
    tipo_manutencao: VARCHAR(100), obrigatório
    descricao: VARCHAR(500), opcional
    duracao_dias: INT, opcional, maior ou igual a 0

voo
    cod_voo: INT, chave primária, obrigatório
    cod_aeronave: INT, chave estrangeira para aeronaves, obrigatório
    cod_aeroporto_origem: CHAR(4), chave estrangeira para aeroportos, obrigatório
    cod_aeroporto_destino: CHAR(4), chave estrangeira para aeroportos, obrigatório
    datahora_estimado_partida: DATETIME, obrigatório
    datahora_estimado_chegada: DATETIME, obrigatório
    datahora_partida: DATETIME, opcional
    datahora_chegada: DATETIME, opcional
    observacoes: VARCHAR(500), opcional

status_voo
    cod_status_voo: INT, chave primária, obrigatório
    cod_voo: INT, chave estrangeira para voo, obrigatório
    status: VARCHAR(30), obrigatório
        valores permitidos: programado, atrasado, cancelado, em_voo, concluido
    datahora: DATETIME, obrigatório
    descricao: VARCHAR(500), opcional

passageiros
    cod_passageiro: INT, chave primária, obrigatório
    nome: VARCHAR(150), obrigatório
    cpf: CHAR(11), obrigatório, único
    data_nascimento: DATE, obrigatório
    nacionalidade: VARCHAR(100), obrigatório

passageiro_voo
    cod_passageiro: INT, chave estrangeira para passageiros, obrigatório
    cod_voo: INT, chave estrangeira para voo, obrigatório
    assento: VARCHAR(10), opcional
    datahora_checkin: DATETIME, opcional
    status: VARCHAR(30), obrigatório
        valores permitidos: comprado, realizou_checkin, embarcou, no_show, cancelado
    chave primária composta: (cod_passageiro, cod_voo)

bagagem
    etiqueta: VARCHAR(50), chave primária, obrigatório
    cod_passageiro: INT, chave estrangeira para passageiros, obrigatório
    cod_voo: INT, chave estrangeira para voo, obrigatório
    peso: DECIMAL(6,2), obrigatório, maior que 0
    status: VARCHAR(30), obrigatório
        valores permitidos: registrada, despachada, entregue, extraviada
    datahora_registro: DATETIME, obrigatório

```
![Diagrama EER](./Diagrama_EER.jpg)
