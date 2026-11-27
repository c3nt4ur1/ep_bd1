-- Dados de exemplo para desenvolvimento e testes.
-- O script pode ser executado novamente sem duplicar os registros. Como as
-- linhas já existentes são mantidas (ON CONFLICT DO NOTHING), para recarregar
-- os dados num banco já populado use: run_entities_setup.py --reset --sample-data

INSERT INTO aeroportos (
    cod_icao, nome, cidade, pais, latitude, longitude, altitude
) VALUES
    ('SBGR', 'Aeroporto Internacional de Sao Paulo/Guarulhos', 'Sao Paulo', 'Brasil', -23.435556, -46.473056, 750),
    ('SBGL', 'Aeroporto Internacional do Rio de Janeiro/Galeao', 'Rio de Janeiro', 'Brasil', -22.809999, -43.250557, 9),
    ('SBBR', 'Aeroporto Internacional de Brasilia', 'Brasilia', 'Brasil', -15.871100, -47.918625, 1066),
    ('SBSV', 'Aeroporto Internacional de Salvador', 'Salvador', 'Brasil', -12.908611, -38.322498, 20)
ON CONFLICT (cod_icao) DO NOTHING;

INSERT INTO modelo_aeronave (
    cod_modelo_aeronave, fabricante, modelo, qtd_assentos, capacidade_carga, autonomia_km
) VALUES
    (1, 'Airbus', 'A320neo', 186, 18600.00, 6300),
    (2, 'Boeing', '737-800', 189, 20800.00, 5765),
    (3, 'Embraer', 'E195-E2', 146, 13200.00, 4800)
ON CONFLICT (cod_modelo_aeronave) DO NOTHING;

INSERT INTO aeronaves (
    cod_aeronave, cod_modelo_aeronave, ano_fabricacao, observacoes
) VALUES
    (1001, 1, 2021, 'Aeronave principal da rota domestica'),
    (1002, 2, 2019, 'Configuracao economica'),
    (1003, 3, 2022, 'Aeronave regional')
ON CONFLICT (cod_aeronave) DO NOTHING;

INSERT INTO status_aeronave (
    cod_status_aeronave, cod_aeronave, status, datahora
) VALUES
    (1, 1001, 'em_operacao', TIMESTAMP '2026-10-21 06:00:00'),
    (2, 1002, 'em_operacao', TIMESTAMP '2026-10-21 06:15:00'),
    (3, 1003, 'em_manutencao', TIMESTAMP '2026-10-20 14:30:00')
ON CONFLICT (cod_status_aeronave) DO NOTHING;

INSERT INTO manutencao_aeronave (
    cod_manutencao, cod_aeronave, data_inicio, data_fim,
    tipo_manutencao, descricao, duracao_dias
) VALUES
    (1, 1003, TIMESTAMP '2026-10-20 14:30:00', NULL,
     'Inspecao preventiva', 'Inspecao dos sistemas hidraulicos', NULL),
    (2, 1002, TIMESTAMP '2026-09-10 08:00:00', TIMESTAMP '2026-09-12 18:00:00',
     'Manutencao de rotina', 'Revisao dos motores', 3)
ON CONFLICT (cod_manutencao) DO NOTHING;

-- A chave de voo e composta por cod_voo e datahora_estimado_partida.
INSERT INTO voo (
    cod_voo, cod_aeronave, cod_aeroporto_origem, cod_aeroporto_destino,
    datahora_estimado_partida, datahora_estimado_chegada,
    datahora_partida, datahora_chegada, observacoes
) VALUES
    (5001, 1001, 'SBGR', 'SBGL',
     TIMESTAMP '2026-10-21 08:00:00', TIMESTAMP '2026-10-21 09:05:00',
     TIMESTAMP '2026-10-21 08:07:00', TIMESTAMP '2026-10-21 09:12:00', 'Voo regular'),
    (5002, 1002, 'SBGL', 'SBBR',
     TIMESTAMP '2026-10-21 10:30:00', TIMESTAMP '2026-10-21 12:15:00',
     NULL, NULL, 'Operacao normal'),
    (5003, 1003, 'SBBR', 'SBSV',
     TIMESTAMP '2026-10-21 13:00:00', TIMESTAMP '2026-10-21 15:00:00',
     NULL, NULL, 'Aguardando liberacao da aeronave')
ON CONFLICT (cod_voo, datahora_estimado_partida) DO NOTHING;

INSERT INTO status_voo (
    cod_status_voo, cod_voo, datahora_estimado_partida, status, datahora, descricao
) VALUES
    (1, 5001, TIMESTAMP '2026-10-21 08:00:00', 'concluido', TIMESTAMP '2026-10-21 09:12:00', 'Voo concluido'),
    (2, 5002, TIMESTAMP '2026-10-21 10:30:00', 'programado', TIMESTAMP '2026-10-21 06:00:00', 'Voo confirmado'),
    (3, 5003, TIMESTAMP '2026-10-21 13:00:00', 'atrasado', TIMESTAMP '2026-10-21 12:30:00', 'Aguardando aeronave')
ON CONFLICT (cod_status_voo) DO NOTHING;

INSERT INTO passageiros (
    cod_passageiro, nome, cpf, data_nascimento, nacionalidade
) VALUES
    (2001, 'Maria da Silva', '11111111101', DATE '1990-05-12', 'Brasileira'),
    (2002, 'Joao Santos', '22222222202', DATE '1985-11-23', 'Brasileiro'),
    (2003, 'Ana Oliveira', '33333333303', DATE '1998-02-08', 'Brasileira'),
    (2004, 'Carlos Pereira', '44444444404', DATE '1979-07-19', 'Brasileiro')
ON CONFLICT (cod_passageiro) DO NOTHING;

INSERT INTO passageiro_voo (
    cod_passageiro, cod_voo, datahora_estimado_partida, assento, datahora_checkin, status
) VALUES
    (2001, 5001, TIMESTAMP '2026-10-21 08:00:00', '12A', TIMESTAMP '2026-10-21 06:20:00', 'embarcou'),
    (2001, 5002, TIMESTAMP '2026-10-21 10:30:00', '08C', NULL, 'comprado'),
    (2002, 5001, TIMESTAMP '2026-10-21 08:00:00', '12B', TIMESTAMP '2026-10-21 06:25:00', 'embarcou'),
    (2003, 5002, TIMESTAMP '2026-10-21 10:30:00', '14F', NULL, 'comprado'),
    (2004, 5003, TIMESTAMP '2026-10-21 13:00:00', '03A', TIMESTAMP '2026-10-21 11:15:00', 'realizou_checkin')
ON CONFLICT (cod_passageiro, cod_voo, datahora_estimado_partida) DO NOTHING;

INSERT INTO bagagem (
    etiqueta, cod_passageiro, cod_voo, datahora_estimado_partida, peso, status, datahora_registro
) VALUES
    ('BAG-2001-01', 2001, 5001, TIMESTAMP '2026-10-21 08:00:00', 18.50, 'despachada', TIMESTAMP '2026-10-21 06:30:00'),
    ('BAG-2002-01', 2002, 5001, TIMESTAMP '2026-10-21 08:00:00', 12.00, 'entregue', TIMESTAMP '2026-10-21 06:32:00'),
    ('BAG-2003-01', 2003, 5002, TIMESTAMP '2026-10-21 10:30:00', 21.30, 'registrada', TIMESTAMP '2026-10-21 09:40:00')
ON CONFLICT (etiqueta) DO NOTHING;

INSERT INTO aeroportos (
    cod_icao, nome, cidade, pais, latitude, longitude, altitude
) VALUES
    ('SBPA', 'Aeroporto Internacional Salgado Filho', 'Porto Alegre', 'Brasil', -29.994428, -51.171429, 3),
    ('SBCF', 'Aeroporto Internacional de Belo Horizonte', 'Belo Horizonte', 'Brasil', -19.624443, -43.971943, 828),
    ('SBRJ', 'Aeroporto Santos Dumont', 'Rio de Janeiro', 'Brasil', -22.910461, -43.163254, 3),
    ('SAEZ', 'Aeroporto Internacional Ministro Pistarini', 'Buenos Aires', 'Argentina', -34.822222, -58.535833, 20),
    ('KMIA', 'Miami International Airport', 'Miami', 'Estados Unidos', 25.795361, -80.290111, 3)
ON CONFLICT (cod_icao) DO NOTHING;

INSERT INTO modelo_aeronave (
    cod_modelo_aeronave, fabricante, modelo, qtd_assentos, capacidade_carga, autonomia_km
) VALUES
    (4, 'Airbus', 'A321neo', 220, 21500.00, 7400),
    (5, 'Boeing', '787-9', 296, 34000.00, 14140),
    (6, 'Embraer', 'E190-E2', 114, 11200.00, 5280)
ON CONFLICT (cod_modelo_aeronave) DO NOTHING;

INSERT INTO aeronaves (
    cod_aeronave, cod_modelo_aeronave, ano_fabricacao, observacoes
) VALUES
    (1004, 4, 2023, 'Aeronave de alta capacidade'),
    (1005, 5, 2020, 'Aeronave para voos internacionais'),
    (1006, 6, 2024, 'Aeronave regional nova'),
    (1007, 1, 2018, 'Aeronave em reserva operacional'),
    (1008, 2, 2017, 'Aeronave aguardando revisao')
ON CONFLICT (cod_aeronave) DO NOTHING;

INSERT INTO status_aeronave (
    cod_status_aeronave, cod_aeronave, status, datahora
) VALUES
    (4, 1004, 'em_operacao', TIMESTAMP '2026-10-21 05:45:00'),
    (5, 1005, 'em_operacao', TIMESTAMP '2026-10-21 05:50:00'),
    (6, 1006, 'indisponivel', TIMESTAMP '2026-10-20 16:00:00'),
    (7, 1007, 'em_operacao', TIMESTAMP '2026-10-21 07:00:00'),
    (8, 1008, 'fora_de_servico', TIMESTAMP '2026-10-01 10:00:00')
ON CONFLICT (cod_status_aeronave) DO NOTHING;

INSERT INTO manutencao_aeronave (
    cod_manutencao, cod_aeronave, data_inicio, data_fim,
    tipo_manutencao, descricao, duracao_dias
) VALUES
    (3, 1006, TIMESTAMP '2026-10-20 16:00:00', NULL,
     'Corretiva', 'Substituicao de componente do trem de pouso', NULL),
    (4, 1008, TIMESTAMP '2026-10-01 10:00:00', NULL,
     'Grande revisao', 'Revisao estrutural programada', NULL),
    (5, 1004, TIMESTAMP '2026-08-05 08:00:00', TIMESTAMP '2026-08-08 17:00:00',
     'Manutencao de rotina', 'Inspecao dos sistemas de navegacao', 4)
ON CONFLICT (cod_manutencao) DO NOTHING;

INSERT INTO voo (
    cod_voo, cod_aeronave, cod_aeroporto_origem, cod_aeroporto_destino,
    datahora_estimado_partida, datahora_estimado_chegada,
    datahora_partida, datahora_chegada, observacoes
) VALUES
    (5004, 1004, 'SBGR', 'SBPA',
     TIMESTAMP '2026-10-21 07:30:00', TIMESTAMP '2026-10-21 09:15:00',
     TIMESTAMP '2026-10-21 07:35:00', TIMESTAMP '2026-10-21 09:20:00', 'Voo regular'),
    (5005, 1005, 'SBGR', 'KMIA',
     TIMESTAMP '2026-10-21 09:00:00', TIMESTAMP '2026-10-21 17:30:00',
     TIMESTAMP '2026-10-21 09:04:00', NULL, 'Voo internacional'),
    (5006, 1006, 'SBCF', 'SBRJ',
     TIMESTAMP '2026-10-21 11:00:00', TIMESTAMP '2026-10-21 12:10:00',
     NULL, NULL, 'Aeronave indisponivel'),
    (5007, 1007, 'SBSV', 'SBGR',
     TIMESTAMP '2026-10-22 06:00:00', TIMESTAMP '2026-10-22 08:20:00',
     NULL, NULL, 'Voo do dia seguinte'),
    (5008, 1002, 'SBBR', 'SAEZ',
     TIMESTAMP '2026-10-22 22:00:00', TIMESTAMP '2026-10-23 01:30:00',
     NULL, NULL, 'Voo internacional noturno'),
    (5009, 1001, 'SBGL', 'SBCF',
     TIMESTAMP '2026-10-22 14:00:00', TIMESTAMP '2026-10-22 15:00:00',
     NULL, NULL, 'Voo regional')
ON CONFLICT (cod_voo, datahora_estimado_partida) DO NOTHING;

INSERT INTO status_voo (
    cod_status_voo, cod_voo, datahora_estimado_partida, status, datahora, descricao
) VALUES
    (4, 5004, TIMESTAMP '2026-10-21 07:30:00', 'concluido', TIMESTAMP '2026-10-21 09:20:00', 'Voo concluido'),
    (5, 5005, TIMESTAMP '2026-10-21 09:00:00', 'em_voo', TIMESTAMP '2026-10-21 12:00:00', 'Voo em andamento'),
    (6, 5006, TIMESTAMP '2026-10-21 11:00:00', 'cancelado', TIMESTAMP '2026-10-21 10:00:00', 'Aeronave indisponivel'),
    (7, 5007, TIMESTAMP '2026-10-22 06:00:00', 'programado', TIMESTAMP '2026-10-21 06:00:00', 'Voo confirmado'),
    (8, 5008, TIMESTAMP '2026-10-22 22:00:00', 'programado', TIMESTAMP '2026-10-21 06:00:00', 'Voo confirmado'),
    (9, 5009, TIMESTAMP '2026-10-22 14:00:00', 'atrasado', TIMESTAMP '2026-10-22 13:30:00', 'Aguardando aeronave')
ON CONFLICT (cod_status_voo) DO NOTHING;

INSERT INTO passageiros (
    cod_passageiro, nome, cpf, data_nascimento, nacionalidade
) VALUES
    (2005, 'Beatriz Costa', '55555555505', DATE '1992-03-14', 'Brasileira'),
    (2006, 'Rafael Almeida', '66666666606', DATE '1988-09-30', 'Brasileiro'),
    (2007, 'Fernanda Martins', '77777777707', DATE '2001-12-05', 'Brasileira'),
    (2008, 'Lucas Rodrigues', '88888888808', DATE '1995-06-21', 'Brasileiro'),
    (2009, 'Sofia Hernandez', '99999999909', DATE '1991-01-17', 'Argentina'),
    (2010, 'Miguel Garcia', '10101010110', DATE '1983-10-11', 'Espanhol'),
    (2011, 'Juliana Mendes', '12121212112', DATE '1997-04-26', 'Brasileira'),
    (2012, 'Pedro Carvalho', '13131313113', DATE '1975-08-09', 'Brasileiro'),
    (2013, 'Camila Ferreira', '14141414114', DATE '2003-11-28', 'Brasileira'),
    (2014, 'Daniel Souza', '15151515115', DATE '1989-02-03', 'Brasileiro'),
    (2015, 'Mariana Ribeiro', '16161616116', DATE '1994-07-16', 'Brasileira'),
    (2016, 'Gustavo Lima', '17171717117', DATE '1980-12-22', 'Brasileiro'),
    (2017, 'Patricia Gomes', '18181818118', DATE '1986-05-09', 'Brasileira'),
    (2018, 'Ricardo Nunes', '19191919119', DATE '1972-03-30', 'Brasileiro')
ON CONFLICT (cod_passageiro) DO NOTHING;

INSERT INTO passageiro_voo (
    cod_passageiro, cod_voo, datahora_estimado_partida, assento, datahora_checkin, status
) VALUES
    (2017, 5004, TIMESTAMP '2026-10-21 07:30:00', '14D', TIMESTAMP '2026-10-21 06:40:00', 'embarcou'),
    (2018, 5004, TIMESTAMP '2026-10-21 07:30:00', '14E', TIMESTAMP '2026-10-21 06:42:00', 'embarcou'),
    (2005, 5004, TIMESTAMP '2026-10-21 07:30:00', '15A', NULL, 'no_show'),
    (2005, 5005, TIMESTAMP '2026-10-21 09:00:00', '22C', TIMESTAMP '2026-10-21 07:25:00', 'embarcou'),
    (2006, 5005, TIMESTAMP '2026-10-21 09:00:00', '22D', TIMESTAMP '2026-10-21 07:32:00', 'embarcou'),
    (2007, 5005, TIMESTAMP '2026-10-21 09:00:00', '23A', TIMESTAMP '2026-10-21 07:38:00', 'embarcou'),
    (2008, 5005, TIMESTAMP '2026-10-21 09:00:00', '23B', NULL, 'cancelado'),
    (2009, 5008, TIMESTAMP '2026-10-22 22:00:00', '04A', NULL, 'comprado'),
    (2010, 5008, TIMESTAMP '2026-10-22 22:00:00', '04B', NULL, 'comprado'),
    (2011, 5007, TIMESTAMP '2026-10-22 06:00:00', '08F', NULL, 'comprado'),
    (2012, 5007, TIMESTAMP '2026-10-22 06:00:00', '09A', NULL, 'no_show'),
    (2013, 5009, TIMESTAMP '2026-10-22 14:00:00', '17C', NULL, 'comprado'),
    (2014, 5009, TIMESTAMP '2026-10-22 14:00:00', '17D', TIMESTAMP '2026-10-22 11:30:00', 'realizou_checkin'),
    (2015, 5002, TIMESTAMP '2026-10-21 10:30:00', '15A', TIMESTAMP '2026-10-21 09:45:00', 'realizou_checkin'),
    (2016, 5003, TIMESTAMP '2026-10-21 13:00:00', '04B', NULL, 'comprado')
ON CONFLICT (cod_passageiro, cod_voo, datahora_estimado_partida) DO NOTHING;

INSERT INTO bagagem (
    etiqueta, cod_passageiro, cod_voo, datahora_estimado_partida, peso, status, datahora_registro
) VALUES
    ('BAG-2017-01', 2017, 5004, TIMESTAMP '2026-10-21 07:30:00', 16.20, 'entregue', TIMESTAMP '2026-10-21 06:45:00'),
    ('BAG-2005-01', 2005, 5004, TIMESTAMP '2026-10-21 07:30:00', 19.80, 'registrada', TIMESTAMP '2026-10-21 06:50:00'),
    ('BAG-2005-02', 2005, 5005, TIMESTAMP '2026-10-21 09:00:00', 22.10, 'registrada', TIMESTAMP '2026-10-21 07:30:00'),
    ('BAG-2006-01', 2006, 5005, TIMESTAMP '2026-10-21 09:00:00', 17.40, 'despachada', TIMESTAMP '2026-10-21 07:35:00'),
    ('BAG-2007-01', 2007, 5005, TIMESTAMP '2026-10-21 09:00:00', 11.70, 'registrada', TIMESTAMP '2026-10-21 07:40:00'),
    ('BAG-2009-01', 2009, 5008, TIMESTAMP '2026-10-22 22:00:00', 20.00, 'registrada', TIMESTAMP '2026-10-22 18:00:00'),
    ('BAG-2013-01', 2013, 5009, TIMESTAMP '2026-10-22 14:00:00', 14.60, 'registrada', TIMESTAMP '2026-10-22 12:30:00')
ON CONFLICT (etiqueta) DO NOTHING;
