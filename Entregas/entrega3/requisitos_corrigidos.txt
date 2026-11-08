Uma companhia aérea deseja construir um sistema para armazenamento e gerenciamento de informações relacionadas às suas operações.

Cada aeroporto possui um código ICAO único, nome, cidade, país, latitude, longitude e altitude. Um voo possui um código de identificação único, data e hora estimadas de partida e de chegada, data e hora efetivas de partida e de chegada e observações. Cada voo possui exatamente um aeroporto de origem e exatamente um aeroporto de destino, enquanto um aeroporto pode ser origem ou destino de vários voos, ou de nenhum.

A companhia possui aeronaves, sendo que cada aeronave possui um código de identificação único, ano de fabricação e observações. Cada aeronave pertence a exatamente um modelo de aeronave, que possui um código de identificação único, nome, fabricante, quantidade de assentos, capacidade de carga e autonomia em quilômetros. Um modelo pode estar associado a várias aeronaves, ou a nenhuma. Uma aeronave pode realizar vários voos, ou nenhum, sendo que cada voo é realizado por exatamente uma aeronave.

Devem ser registrados os estados das aeronaves e dos voos ao longo do tempo. Cada registro de status de aeronave possui um código de identificação único, um nome e a data e hora do registro. Cada registro de status de voo possui um código de identificação único, um nome, uma descrição e a data e hora do registro. Toda aeronave possui pelo menos um registro de status, podendo possuir vários, e todo voo possui pelo menos um registro de status, podendo possuir vários. Cada registro de status pertence a exatamente uma aeronave ou a exatamente um voo, conforme o caso.

Também devem ser registradas as manutenções realizadas nas aeronaves. Cada manutenção possui um código de identificação único, data de início, data de fim, duração em dias, tipo de manutenção e descrição. Uma aeronave pode passar por várias manutenções, ou por nenhuma, enquanto cada manutenção está associada a exatamente uma aeronave.

Os passageiros também são registrados. Cada passageiro possui um código de identificação único, nome, CPF, data de nascimento e nacionalidade. Um passageiro pode embarcar em vários voos, ou em nenhum, e um voo pode possuir vários passageiros, ou nenhum. Para cada embarque devem ser registrados o assento atribuído, a data e hora do check-in e o status do embarque.

Os passageiros também podem despachar bagagens. Cada bagagem possui uma etiqueta de identificação única, peso, status e data e hora de registro. Um passageiro pode despachar várias bagagens, ou nenhuma, enquanto cada bagagem está associada a exatamente um passageiro.
