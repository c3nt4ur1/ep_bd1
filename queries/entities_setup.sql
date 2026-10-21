CREATE TABLE aeroportos (
    cod_icao CHAR(4) PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    cidade VARCHAR(100) NOT NULL,
    pais VARCHAR(100) NOT NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,
    altitude INTEGER
);

CREATE TABLE modelo_aeronave (
    cod_modelo_aeronave INTEGER PRIMARY KEY,
    fabricante VARCHAR(100) NOT NULL,
    modelo VARCHAR(100) NOT NULL,
    qtd_assentos INTEGER NOT NULL CHECK (qtd_assentos > 0),
    capacidade_carga DECIMAL(10, 2) NOT NULL CHECK (capacidade_carga >= 0),
    autonomia_km INTEGER NOT NULL CHECK (autonomia_km > 0)
);

CREATE TABLE aeronaves (
    cod_aeronave INTEGER PRIMARY KEY,
    cod_modelo_aeronave INTEGER NOT NULL
        REFERENCES modelo_aeronave (cod_modelo_aeronave),
    ano_fabricacao INTEGER NOT NULL,
    observacoes VARCHAR(500)
);

CREATE TABLE status_aeronave (
    cod_status_aeronave INTEGER PRIMARY KEY,
    cod_aeronave INTEGER NOT NULL
        REFERENCES aeronaves (cod_aeronave),
    status VARCHAR(20) NOT NULL CHECK (
        status IN (
            'em_operacao',
            'em_manutencao',
            'indisponivel',
            'fora_de_servico'
        )
    ),
    datahora TIMESTAMP NOT NULL
);

CREATE TABLE manutencao_aeronave (
    cod_manutencao INTEGER PRIMARY KEY,
    cod_aeronave INTEGER NOT NULL
        REFERENCES aeronaves (cod_aeronave),
    data_inicio TIMESTAMP NOT NULL,
    data_fim TIMESTAMP,
    tipo_manutencao VARCHAR(100) NOT NULL,
    descricao VARCHAR(500),
    duracao_dias INTEGER CHECK (duracao_dias >= 0)
);

CREATE TABLE voo (
    cod_voo INTEGER,
    cod_aeronave INTEGER NOT NULL
        REFERENCES aeronaves (cod_aeronave),
    cod_aeroporto_origem CHAR(4) NOT NULL
        REFERENCES aeroportos (cod_icao),
    cod_aeroporto_destino CHAR(4) NOT NULL
        REFERENCES aeroportos (cod_icao),
    datahora_estimado_partida TIMESTAMP NOT NULL,
    datahora_estimado_chegada TIMESTAMP NOT NULL,
    datahora_partida TIMESTAMP,
    datahora_chegada TIMESTAMP,
    observacoes VARCHAR(500),
    PRIMARY KEY(cod_voo, datahora_estimado_partida)
);

CREATE TABLE status_voo (
    cod_status_voo INTEGER PRIMARY KEY,
    cod_voo INTEGER NOT NULL
        ,
    datahora_estimado_partida TIMESTAMP NOT NULL,
    status VARCHAR(30) NOT NULL CHECK (
        status IN ('programado', 'atrasado', 'cancelado', 'em_voo', 'concluido')
    ),
    datahora TIMESTAMP NOT NULL,
    descricao VARCHAR(500),
    FOREIGN KEY (cod_voo, datahora_estimado_partida)
        REFERENCES voo (cod_voo, datahora_estimado_partida)
);

CREATE TABLE passageiros (
    cod_passageiro INTEGER PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    cpf CHAR(11) NOT NULL UNIQUE,
    data_nascimento DATE NOT NULL,
    nacionalidade VARCHAR(100) NOT NULL
);

CREATE TABLE passageiro_voo (
    cod_passageiro INTEGER NOT NULL
        REFERENCES passageiros (cod_passageiro),
    cod_voo INTEGER NOT NULL
        ,
    datahora_estimado_partida TIMESTAMP NOT NULL,
    assento VARCHAR(10),
    datahora_checkin TIMESTAMP,
    status VARCHAR(30) NOT NULL CHECK (
        status IN (
            'comprado',
            'realizou_checkin',
            'embarcou',
            'no_show',
            'cancelado'
        )
    ),
    PRIMARY KEY (cod_passageiro, cod_voo, datahora_estimado_partida),
    FOREIGN KEY (cod_voo, datahora_estimado_partida)
        REFERENCES voo (cod_voo, datahora_estimado_partida)
);

CREATE TABLE bagagem (
    etiqueta VARCHAR(50) PRIMARY KEY,
    cod_passageiro INTEGER NOT NULL
        REFERENCES passageiros (cod_passageiro),
    cod_voo INTEGER NOT NULL
        ,
    datahora_estimado_partida TIMESTAMP NOT NULL,
    peso DECIMAL(6, 2) NOT NULL CHECK (peso > 0),
    status VARCHAR(30) NOT NULL CHECK (
        status IN ('registrada', 'despachada', 'entregue', 'extraviada')
    ),
    datahora_registro TIMESTAMP NOT NULL,
    FOREIGN KEY (cod_voo, datahora_estimado_partida)
        REFERENCES voo (cod_voo, datahora_estimado_partida)
);
