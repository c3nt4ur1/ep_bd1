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

### Requisitos de dados
Uma companhia aérea deseja construir um sistema para armazenamento e gerenciamento de informações relacionadas às suas operações.

Cada aeroporto possui um código ICAO único, nome, cidade, país, latitude, longitude e altitude. Um voo possui um código de identificação único, data e hora estimadas de partida e de chegada, data e hora efetivas de partida e de chegada e observações. Cada voo possui exatamente um aeroporto de origem e exatamente um aeroporto de destino, enquanto um aeroporto pode ser origem ou destino de vários voos, ou de nenhum.

A companhia possui aeronaves, sendo que cada aeronave possui um código de identificação único, ano de fabricação e observações. Cada aeronave pertence a exatamente um modelo de aeronave, que possui um código de identificação único, nome, fabricante, quantidade de assentos, capacidade de carga e autonomia em quilômetros. Um modelo pode estar associado a várias aeronaves, ou a nenhuma. Uma aeronave pode realizar vários voos, ou nenhum, sendo que cada voo é realizado por exatamente uma aeronave.

Devem ser registrados os estados das aeronaves e dos voos ao longo do tempo. Cada registro de status de aeronave possui um código de identificação único, um nome e a data e hora do registro. Cada registro de status de voo possui um código de identificação único, um nome, uma descrição e a data e hora do registro. Toda aeronave possui pelo menos um registro de status, podendo possuir vários, e todo voo possui pelo menos um registro de status, podendo possuir vários. Cada registro de status pertence a exatamente uma aeronave ou a exatamente um voo, conforme o caso.

Também devem ser registradas as manutenções realizadas nas aeronaves. Cada manutenção possui um código de identificação único, data de início, data de fim, duração em dias, tipo de manutenção e descrição. Uma aeronave pode passar por várias manutenções, ou por nenhuma, enquanto cada manutenção está associada a exatamente uma aeronave.

Os passageiros também são registrados. Cada passageiro possui um código de identificação único, nome, CPF, data de nascimento e nacionalidade. Um passageiro pode embarcar em vários voos, ou em nenhum, e um voo pode possuir vários passageiros, ou nenhum. Para cada embarque devem ser registrados o assento atribuído, a data e hora do check-in e o status do embarque.

Os passageiros também podem despachar bagagens. Cada bagagem possui uma etiqueta de identificação única, peso, status e data e hora de registro. Um passageiro pode despachar várias bagagens, ou nenhuma, enquanto cada bagagem está associada a exatamente um passageiro.

### Diagrama Entidade-Relacionamento Estendido 

![Diagrama EER](./Diagrama_EER_corrigido.jpg)