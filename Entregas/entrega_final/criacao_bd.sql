-- =============================================================================
-- Banco de Dados 1 - EACH-USP - Entrega final
-- Sistema de operações de uma companhia aérea
--
-- Script de criação do banco (PostgreSQL 14 ou superior).
--
-- Grupo:
--   Gabriel Manhas Vieira    - 16867240
--   Adriano Naime Bonin      - 16851013
--   Erick Belleza Spina      - 16984999
--   Lucas de Jesus Carvalho  - 15591300
--
-- Conteúdo:
--   1. Sequências dos códigos gerados pelo banco
--   2. Tabelas, com chaves primárias, estrangeiras, UNIQUE e CHECK
--      (resultado do mapeamento EER -> relacional, ver mapeamento.md)
--   3. Restrições e índices adicionais
--   4. Views de status atual
--   5. Funções PL/pgSQL com as regras de negócio usadas pelo backend
--
-- O script falha se as tabelas já existirem. Para recriar tudo do zero,
-- APAGANDO TODOS OS DADOS, descomente o bloco abaixo.
-- =============================================================================

-- DROP VIEW IF EXISTS vw_status_atual_voo, vw_status_atual_aeronave CASCADE;
-- DROP TABLE IF EXISTS bagagem, passageiro_voo, passageiros, status_voo, voo,
--     manutencao_aeronave, status_aeronave, aeronaves, modelo_aeronave, aeroportos CASCADE;
-- DROP SEQUENCE IF EXISTS seq_status_voo, seq_status_aeronave, seq_manutencao_aeronave;

-- -----------------------------------------------------------------------------
-- 1. Sequências
-- -----------------------------------------------------------------------------
-- Registros criados pelo sistema (status e manutenções) recebem o código da
-- sequência; as demais entidades têm códigos de negócio informados pelo usuário.

CREATE SEQUENCE seq_status_aeronave;
CREATE SEQUENCE seq_manutencao_aeronave;
CREATE SEQUENCE seq_status_voo;

-- -----------------------------------------------------------------------------
-- 2. Tabelas
-- -----------------------------------------------------------------------------

-- Entidade AEROPORTO (passo 1).
CREATE TABLE aeroportos (
    cod_icao   CHAR(4)       NOT NULL,
    nome       VARCHAR(100)  NOT NULL,
    cidade     VARCHAR(100)  NOT NULL,
    pais       VARCHAR(100)  NOT NULL,
    latitude   DECIMAL(9, 6) NOT NULL,
    longitude  DECIMAL(9, 6) NOT NULL,
    altitude   INTEGER,
    CONSTRAINT pk_aeroportos PRIMARY KEY (cod_icao)
);

-- Entidade MODELO DE AERONAVE (passo 1).
CREATE TABLE modelo_aeronave (
    cod_modelo_aeronave INTEGER        NOT NULL,
    fabricante          VARCHAR(100)   NOT NULL,
    modelo              VARCHAR(100)   NOT NULL,
    qtd_assentos        INTEGER        NOT NULL,
    capacidade_carga    DECIMAL(10, 2) NOT NULL,
    autonomia_km        INTEGER        NOT NULL,
    CONSTRAINT pk_modelo_aeronave PRIMARY KEY (cod_modelo_aeronave),
    CONSTRAINT ck_modelo_qtd_assentos CHECK (qtd_assentos > 0),
    CONSTRAINT ck_modelo_capacidade_carga CHECK (capacidade_carga >= 0),
    CONSTRAINT ck_modelo_autonomia CHECK (autonomia_km > 0)
);

-- Entidade AERONAVE (passo 1) + relacionamento 1:N "possui" com MODELO (passo 4).
CREATE TABLE aeronaves (
    cod_aeronave        INTEGER      NOT NULL,
    cod_modelo_aeronave INTEGER      NOT NULL,
    ano_fabricacao      INTEGER      NOT NULL,
    observacoes         VARCHAR(500),
    CONSTRAINT pk_aeronaves PRIMARY KEY (cod_aeronave),
    CONSTRAINT fk_aeronaves_modelo FOREIGN KEY (cod_modelo_aeronave)
        REFERENCES modelo_aeronave (cod_modelo_aeronave)
);

-- Entidade STATUS DA AERONAVE (passo 1) + relacionamento 1:N "possui status" (passo 4).
CREATE TABLE status_aeronave (
    cod_status_aeronave INTEGER     NOT NULL DEFAULT nextval('seq_status_aeronave'),
    cod_aeronave        INTEGER     NOT NULL,
    status              VARCHAR(20) NOT NULL,
    datahora            TIMESTAMP   NOT NULL,
    CONSTRAINT pk_status_aeronave PRIMARY KEY (cod_status_aeronave),
    CONSTRAINT fk_status_aeronave_aeronave FOREIGN KEY (cod_aeronave)
        REFERENCES aeronaves (cod_aeronave),
    CONSTRAINT ck_status_aeronave_status CHECK (
        status IN ('em_operacao', 'em_manutencao', 'indisponivel', 'fora_de_servico')
    )
);

-- Entidade MANUTENÇÃO (passo 1) + relacionamento 1:N "requer" (passo 4).
-- data_fim e duracao_dias ficam nulos enquanto a manutenção está em aberto.
CREATE TABLE manutencao_aeronave (
    cod_manutencao  INTEGER      NOT NULL DEFAULT nextval('seq_manutencao_aeronave'),
    cod_aeronave    INTEGER      NOT NULL,
    data_inicio     TIMESTAMP    NOT NULL,
    data_fim        TIMESTAMP,
    tipo_manutencao VARCHAR(100) NOT NULL,
    descricao       VARCHAR(500),
    duracao_dias    INTEGER,
    CONSTRAINT pk_manutencao_aeronave PRIMARY KEY (cod_manutencao),
    CONSTRAINT fk_manutencao_aeronave FOREIGN KEY (cod_aeronave)
        REFERENCES aeronaves (cod_aeronave),
    CONSTRAINT ck_manutencao_duracao CHECK (duracao_dias >= 0),
    CONSTRAINT ck_manutencao_periodo CHECK (data_fim IS NULL OR data_fim >= data_inicio)
);

-- Entidade VOO (passo 1, chave composta pelo número do voo e pela partida
-- prevista, passo 1.4) + relacionamentos 1:N "realiza", "origem" e "destino" (passo 4).
CREATE TABLE voo (
    cod_voo                   INTEGER      NOT NULL,
    datahora_estimado_partida TIMESTAMP    NOT NULL,
    cod_aeronave              INTEGER      NOT NULL,
    cod_aeroporto_origem      CHAR(4)      NOT NULL,
    cod_aeroporto_destino     CHAR(4)      NOT NULL,
    datahora_estimado_chegada TIMESTAMP    NOT NULL,
    datahora_embarque         TIMESTAMP,
    datahora_partida          TIMESTAMP,
    datahora_chegada          TIMESTAMP,
    observacoes               VARCHAR(500),
    CONSTRAINT pk_voo PRIMARY KEY (cod_voo, datahora_estimado_partida),
    CONSTRAINT fk_voo_aeronave FOREIGN KEY (cod_aeronave)
        REFERENCES aeronaves (cod_aeronave),
    CONSTRAINT fk_voo_origem FOREIGN KEY (cod_aeroporto_origem)
        REFERENCES aeroportos (cod_icao),
    CONSTRAINT fk_voo_destino FOREIGN KEY (cod_aeroporto_destino)
        REFERENCES aeroportos (cod_icao),
    CONSTRAINT ck_voo_horario_estimado CHECK (datahora_estimado_chegada > datahora_estimado_partida)
);

-- Entidade STATUS DO VOO (passo 1) + relacionamento 1:N "possui status" (passo 4).
CREATE TABLE status_voo (
    cod_status_voo            INTEGER      NOT NULL DEFAULT nextval('seq_status_voo'),
    cod_voo                   INTEGER      NOT NULL,
    datahora_estimado_partida TIMESTAMP    NOT NULL,
    status                    VARCHAR(30)  NOT NULL,
    datahora                  TIMESTAMP    NOT NULL,
    descricao                 VARCHAR(500),
    CONSTRAINT pk_status_voo PRIMARY KEY (cod_status_voo),
    CONSTRAINT fk_status_voo_voo FOREIGN KEY (cod_voo, datahora_estimado_partida)
        REFERENCES voo (cod_voo, datahora_estimado_partida),
    CONSTRAINT ck_status_voo_status CHECK (
        status IN ('programado', 'atrasado', 'cancelado', 'em_voo', 'concluido')
    )
);

-- Entidade PASSAGEIRO (passo 1). O CPF é a outra chave candidata (passo 1.3).
CREATE TABLE passageiros (
    cod_passageiro  INTEGER      NOT NULL,
    nome            VARCHAR(150) NOT NULL,
    cpf             CHAR(11)     NOT NULL,
    data_nascimento DATE         NOT NULL,
    nacionalidade   VARCHAR(100) NOT NULL,
    CONSTRAINT pk_passageiros PRIMARY KEY (cod_passageiro),
    CONSTRAINT uq_passageiros_cpf UNIQUE (cpf)
);

-- Relacionamento M:N "embarca" entre PASSAGEIRO e VOO (passo 5).
CREATE TABLE passageiro_voo (
    cod_passageiro            INTEGER     NOT NULL,
    cod_voo                   INTEGER     NOT NULL,
    datahora_estimado_partida TIMESTAMP   NOT NULL,
    assento                   VARCHAR(10),
    datahora_checkin          TIMESTAMP,
    status                    VARCHAR(30) NOT NULL,
    CONSTRAINT pk_passageiro_voo PRIMARY KEY (cod_passageiro, cod_voo, datahora_estimado_partida),
    CONSTRAINT fk_passageiro_voo_passageiro FOREIGN KEY (cod_passageiro)
        REFERENCES passageiros (cod_passageiro),
    CONSTRAINT fk_passageiro_voo_voo FOREIGN KEY (cod_voo, datahora_estimado_partida)
        REFERENCES voo (cod_voo, datahora_estimado_partida),
    CONSTRAINT ck_passageiro_voo_status CHECK (
        status IN ('comprado', 'realizou_checkin', 'embarcou', 'no_show', 'cancelado')
    )
);

-- Entidade BAGAGEM (passo 1) + relacionamentos 1:N "despacha" (passageiro) e
-- "transporta" (voo) (passo 4).
CREATE TABLE bagagem (
    etiqueta                  VARCHAR(50)  NOT NULL,
    cod_passageiro            INTEGER      NOT NULL,
    cod_voo                   INTEGER      NOT NULL,
    datahora_estimado_partida TIMESTAMP    NOT NULL,
    peso                      DECIMAL(6, 2) NOT NULL,
    status                    VARCHAR(30)  NOT NULL,
    datahora_registro         TIMESTAMP    NOT NULL,
    CONSTRAINT pk_bagagem PRIMARY KEY (etiqueta),
    CONSTRAINT fk_bagagem_passageiro FOREIGN KEY (cod_passageiro)
        REFERENCES passageiros (cod_passageiro),
    CONSTRAINT fk_bagagem_voo FOREIGN KEY (cod_voo, datahora_estimado_partida)
        REFERENCES voo (cod_voo, datahora_estimado_partida),
    CONSTRAINT ck_bagagem_peso CHECK (peso > 0),
    CONSTRAINT ck_bagagem_status CHECK (status IN ('registrada', 'despachada', 'entregue', 'extraviada'))
);

ALTER SEQUENCE seq_status_aeronave OWNED BY status_aeronave.cod_status_aeronave;
ALTER SEQUENCE seq_manutencao_aeronave OWNED BY manutencao_aeronave.cod_manutencao;
ALTER SEQUENCE seq_status_voo OWNED BY status_voo.cod_status_voo;

-- -----------------------------------------------------------------------------
-- 3. Restrições e índices adicionais
-- -----------------------------------------------------------------------------

-- Um assento não pode ser ocupado por dois passageiros ativos no mesmo voo.
CREATE UNIQUE INDEX ux_passageiro_voo_assento
    ON passageiro_voo (cod_voo, datahora_estimado_partida, assento)
    WHERE assento IS NOT NULL AND status <> 'cancelado';

-- Uma aeronave tem no máximo uma manutenção em aberto.
CREATE UNIQUE INDEX ux_manutencao_aberta
    ON manutencao_aeronave (cod_aeronave)
    WHERE data_fim IS NULL;

-- Índices para as consultas por data, aeroporto, aeronave, voo e passageiro.
CREATE INDEX ix_voo_partida ON voo (datahora_estimado_partida);
CREATE INDEX ix_voo_origem ON voo (cod_aeroporto_origem, datahora_estimado_partida);
CREATE INDEX ix_voo_destino ON voo (cod_aeroporto_destino, datahora_estimado_chegada);
CREATE INDEX ix_voo_aeronave ON voo (cod_aeronave, datahora_estimado_partida);
CREATE INDEX ix_status_voo_voo ON status_voo (cod_voo, datahora_estimado_partida, datahora);
CREATE INDEX ix_status_aeronave_aeronave ON status_aeronave (cod_aeronave, datahora);
CREATE INDEX ix_manutencao_aeronave_aeronave ON manutencao_aeronave (cod_aeronave, data_inicio);
CREATE INDEX ix_passageiro_voo_voo ON passageiro_voo (cod_voo, datahora_estimado_partida);
CREATE INDEX ix_bagagem_passageiro_voo ON bagagem (cod_passageiro, cod_voo, datahora_estimado_partida);
CREATE INDEX ix_bagagem_voo ON bagagem (cod_voo, datahora_estimado_partida);

-- -----------------------------------------------------------------------------
-- 4. Views de status atual
-- -----------------------------------------------------------------------------
-- O status atual é o registro mais recente; empates no horário são resolvidos
-- pelo maior código (o registro inserido por último).

CREATE VIEW vw_status_atual_voo AS
SELECT DISTINCT ON (cod_voo, datahora_estimado_partida)
       cod_voo, datahora_estimado_partida, status, datahora, descricao
FROM status_voo
ORDER BY cod_voo, datahora_estimado_partida, datahora DESC, cod_status_voo DESC;

CREATE VIEW vw_status_atual_aeronave AS
SELECT DISTINCT ON (cod_aeronave) cod_aeronave, status, datahora
FROM status_aeronave
ORDER BY cod_aeronave, datahora DESC, cod_status_aeronave DESC;

-- -----------------------------------------------------------------------------
-- 5. Funções PL/pgSQL (regras de negócio usadas pelo backend)
-- -----------------------------------------------------------------------------
-- Cópia de queries/operations.sql. Os DROP FUNCTION IF EXISTS permitem reexecutar
-- esta seção; o SET abaixo esconde os avisos de "função não existe".

SET client_min_messages = warning;

-- Funções PL/pgSQL usadas pelas consultas do backend.
--
-- Toda operação de escrita é uma função: ela valida as regras de negócio, executa
-- os comandos e devolve as linhas afetadas. Como a chamada da função é um único
-- comando em autocommit, a operação inteira é atômica. Violações de regra são
-- sinalizadas com RAISE EXCEPTION ... USING ERRCODE = 'P0001', que o backend
-- devolve como HTTP 422 com a mensagem da exceção (specs/01-infraestrutura.md).
--
-- O script é idempotente. Cada função é removida antes de ser recriada para que
-- mudanças no tipo de retorno não impeçam a reexecução.

-- ---------------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------------

-- Layout de assentos (decisão 4 do README das specs): 6 assentos por fileira,
-- letras A a F, fileira com 2 dígitos. Um modelo com 146 assentos vai de 01A a 25B.
DROP FUNCTION IF EXISTS fn_layout_assentos(INTEGER);
CREATE FUNCTION fn_layout_assentos(p_qtd INTEGER)
RETURNS TABLE (assento VARCHAR, fileira INTEGER, letra CHAR(1))
LANGUAGE sql IMMUTABLE AS $$
    SELECT (lpad(((n - 1) / 6 + 1)::text, 2, '0') || substr('ABCDEF', ((n - 1) % 6) + 1, 1))::varchar,
           (n - 1) / 6 + 1,
           substr('ABCDEF', ((n - 1) % 6) + 1, 1)::char(1)
    FROM generate_series(1, p_qtd) AS n
$$;

-- Distância em km entre dois aeroportos (fórmula de Haversine sobre
-- latitude/longitude). Retorna NULL se algum aeroporto não existir.
DROP FUNCTION IF EXISTS fn_distancia_km(VARCHAR, VARCHAR);
CREATE FUNCTION fn_distancia_km(p_origem VARCHAR, p_destino VARCHAR)
RETURNS NUMERIC
LANGUAGE sql STABLE AS $$
    SELECT ROUND((2 * 6371 * asin(LEAST(1, sqrt(
               power(sin(radians(d.latitude - o.latitude) / 2), 2)
             + cos(radians(o.latitude)) * cos(radians(d.latitude))
             * power(sin(radians(d.longitude - o.longitude) / 2), 2)
           ))))::numeric, 1)
    FROM aeroportos o, aeroportos d
    WHERE o.cod_icao = upper(p_origem)
      AND d.cod_icao = upper(p_destino)
$$;

-- Rótulo em português de um status (usado nas mensagens de erro).
DROP FUNCTION IF EXISTS fn_rotulo_status(VARCHAR);
CREATE FUNCTION fn_rotulo_status(p_status VARCHAR)
RETURNS VARCHAR
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE p_status
               WHEN 'programado'       THEN 'programado'
               WHEN 'atrasado'         THEN 'atrasado'
               WHEN 'em_voo'           THEN 'em voo'
               WHEN 'concluido'        THEN 'concluído'
               WHEN 'cancelado'        THEN 'cancelado'
               WHEN 'em_operacao'      THEN 'em operação'
               WHEN 'em_manutencao'    THEN 'em manutenção'
               WHEN 'indisponivel'     THEN 'indisponível'
               WHEN 'fora_de_servico'  THEN 'fora de serviço'
               WHEN 'comprado'         THEN 'comprado'
               WHEN 'realizou_checkin' THEN 'check-in realizado'
               WHEN 'embarcou'         THEN 'embarcou'
               WHEN 'no_show'          THEN 'no-show'
               ELSE COALESCE(p_status, 'sem status')
           END::varchar
$$;

-- Cria um voo programado e valida rota, aeronave, autonomia e conflitos.
DROP FUNCTION IF EXISTS fn_criar_voo(INTEGER, INTEGER, VARCHAR, VARCHAR, TIMESTAMP, TIMESTAMP, VARCHAR);
CREATE FUNCTION fn_criar_voo(
    p_cod_voo          INTEGER,
    p_cod_aeronave     INTEGER,
    p_origem           VARCHAR,
    p_destino          VARCHAR,
    p_partida          TIMESTAMP,
    p_chegada          TIMESTAMP,
    p_observacoes      VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    cod_voo                       INTEGER,
    datahora_estimado_partida     TIMESTAMP,
    datahora_estimado_chegada     TIMESTAMP,
    cod_aeronave                  INTEGER,
    cod_aeroporto_origem          CHAR(4),
    cod_aeroporto_destino         CHAR(4),
    status_atual                  VARCHAR
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_origem       VARCHAR := upper(NULLIF(trim(p_origem), ''));
    v_destino      VARCHAR := upper(NULLIF(trim(p_destino), ''));
    v_modelo       modelo_aeronave%ROWTYPE;
    v_status       VARCHAR;
    v_conflito     voo%ROWTYPE;
    v_distancia    NUMERIC;
    v_datahora     TIMESTAMP := LOCALTIMESTAMP(0);
    v_observacoes  VARCHAR := NULLIF(trim(p_observacoes), '');
BEGIN
    IF p_cod_voo IS NULL OR p_cod_voo <= 0 THEN
        RAISE EXCEPTION 'O número do voo deve ser um inteiro positivo.' USING ERRCODE = 'P0001';
    END IF;
    IF p_partida IS NULL OR p_chegada IS NULL OR p_chegada <= p_partida THEN
        RAISE EXCEPTION 'A chegada prevista deve ser posterior à partida prevista.' USING ERRCODE = 'P0001';
    END IF;
    IF v_origem IS NULL OR v_destino IS NULL THEN
        RAISE EXCEPTION 'Informe os aeroportos de origem e destino.' USING ERRCODE = 'P0001';
    END IF;
    IF v_origem = v_destino THEN
        RAISE EXCEPTION 'A origem e o destino devem ser diferentes.' USING ERRCODE = 'P0001';
    END IF;
    IF char_length(v_observacoes) > 500 THEN
        RAISE EXCEPTION 'As observações devem ter no máximo 500 caracteres.' USING ERRCODE = 'P0001';
    END IF;
    PERFORM 1 FROM aeroportos a WHERE a.cod_icao = v_origem;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeroporto de origem % não encontrado.', v_origem USING ERRCODE = 'P0001';
    END IF;
    PERFORM 1 FROM aeroportos a WHERE a.cod_icao = v_destino;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeroporto de destino % não encontrado.', v_destino USING ERRCODE = 'P0001';
    END IF;

    SELECT m.* INTO v_modelo
    FROM aeronaves a
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    WHERE a.cod_aeronave = p_cod_aeronave
    FOR UPDATE OF a;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeronave % não encontrada.', p_cod_aeronave USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status INTO v_status
    FROM vw_status_atual_aeronave s
    WHERE s.cod_aeronave = p_cod_aeronave;
    IF COALESCE(v_status, '') <> 'em_operacao' THEN
        RAISE EXCEPTION 'Aeronave % está %: somente aeronaves em operação podem receber voos.',
            p_cod_aeronave, fn_rotulo_status(v_status) USING ERRCODE = 'P0001';
    END IF;

    SELECT v.* INTO v_conflito
    FROM voo v
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE v.cod_aeronave = p_cod_aeronave
      AND COALESCE(s.status, '') <> 'cancelado'
      AND v.datahora_estimado_partida < p_chegada
      AND v.datahora_estimado_chegada > p_partida
    ORDER BY v.datahora_estimado_partida
    LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Aeronave % já está alocada no voo % (% a %).',
            p_cod_aeronave, v_conflito.cod_voo,
            to_char(v_conflito.datahora_estimado_partida, 'DD/MM/YYYY HH24:MI'),
            to_char(v_conflito.datahora_estimado_chegada, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    v_distancia := fn_distancia_km(v_origem, v_destino);
    IF v_distancia > v_modelo.autonomia_km THEN
        RAISE EXCEPTION 'Autonomia insuficiente: a aeronave % alcança % km e a rota tem % km.',
            p_cod_aeronave, v_modelo.autonomia_km, v_distancia USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO voo (
        cod_voo, cod_aeronave, cod_aeroporto_origem, cod_aeroporto_destino,
        datahora_estimado_partida, datahora_estimado_chegada, observacoes
    ) VALUES (
        p_cod_voo, p_cod_aeronave, v_origem, v_destino,
        p_partida, p_chegada, v_observacoes
    );
    INSERT INTO status_voo (
        cod_voo, datahora_estimado_partida, status, datahora, descricao
    ) VALUES (
        p_cod_voo, p_partida, 'programado', v_datahora, 'Voo criado'
    );

    RETURN QUERY
    SELECT p_cod_voo, p_partida, p_chegada, p_cod_aeronave,
           v_origem::CHAR(4), v_destino::CHAR(4), 'programado'::VARCHAR;
END;
$$;

-- ---------------------------------------------------------------------------
-- RF09: manutenção e status de aeronaves (specs/04-aeronaves-manutencao.md)
-- ---------------------------------------------------------------------------

-- Coloca a aeronave em manutenção: cria a manutenção em aberto e o status
-- em_manutencao no mesmo horário. Devolve a manutenção e os voos não cancelados
-- da aeronave com partida a partir do início (não os altera: o operador troca a
-- aeronave ou cancela cada voo).
DROP FUNCTION IF EXISTS fn_iniciar_manutencao(INTEGER, VARCHAR, VARCHAR, TIMESTAMP);
CREATE FUNCTION fn_iniciar_manutencao(
    p_cod_aeronave INTEGER,
    p_tipo         VARCHAR,
    p_descricao    VARCHAR,
    p_data_inicio  TIMESTAMP DEFAULT NULL
)
RETURNS TABLE (
    cod_manutencao  INTEGER,
    cod_aeronave    INTEGER,
    tipo_manutencao VARCHAR,
    descricao       VARCHAR,
    data_inicio     TIMESTAMP,
    voos_afetados   JSONB
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_inicio TIMESTAMP := COALESCE(p_data_inicio, LOCALTIMESTAMP(0));
    v_tipo   VARCHAR := NULLIF(TRIM(p_tipo), '');
    v_aberta manutencao_aeronave%ROWTYPE;
    v_status VARCHAR;
    v_ultimo TIMESTAMP;
    v_cod    INTEGER;
BEGIN
    PERFORM 1 FROM aeronaves a WHERE a.cod_aeronave = p_cod_aeronave FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeronave % não encontrada.', p_cod_aeronave USING ERRCODE = 'P0001';
    END IF;
    IF v_tipo IS NULL THEN
        RAISE EXCEPTION 'Informe o tipo de manutenção.' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_aberta
    FROM manutencao_aeronave ma
    WHERE ma.cod_aeronave = p_cod_aeronave AND ma.data_fim IS NULL;
    IF FOUND THEN
        RAISE EXCEPTION 'Aeronave % já está em manutenção (%, desde %).',
            p_cod_aeronave, v_aberta.tipo_manutencao, to_char(v_aberta.data_inicio, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status, s.datahora INTO v_status, v_ultimo
    FROM vw_status_atual_aeronave s
    WHERE s.cod_aeronave = p_cod_aeronave;
    IF v_status IN ('em_manutencao', 'fora_de_servico') THEN
        RAISE EXCEPTION 'Aeronave % está %: não é possível iniciar uma manutenção.',
            p_cod_aeronave, fn_rotulo_status(v_status) USING ERRCODE = 'P0001';
    END IF;
    IF v_ultimo IS NOT NULL AND v_inicio < v_ultimo THEN
        RAISE EXCEPTION 'O início da manutenção (%) não pode ser anterior ao último status da aeronave (%).',
            to_char(v_inicio, 'DD/MM/YYYY HH24:MI'), to_char(v_ultimo, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO manutencao_aeronave (cod_aeronave, data_inicio, data_fim, tipo_manutencao, descricao, duracao_dias)
    VALUES (p_cod_aeronave, v_inicio, NULL, v_tipo, NULLIF(TRIM(p_descricao), ''), NULL)
    RETURNING manutencao_aeronave.cod_manutencao INTO v_cod;

    INSERT INTO status_aeronave (cod_aeronave, status, datahora)
    VALUES (p_cod_aeronave, 'em_manutencao', v_inicio);

    RETURN QUERY
    SELECT ma.cod_manutencao,
           ma.cod_aeronave,
           ma.tipo_manutencao,
           ma.descricao,
           ma.data_inicio,
           COALESCE((
               SELECT jsonb_agg(jsonb_build_object(
                          'cod_voo', v.cod_voo,
                          'datahora_estimado_partida', v.datahora_estimado_partida,
                          'datahora_estimado_chegada', v.datahora_estimado_chegada,
                          'origem', v.cod_aeroporto_origem,
                          'destino', v.cod_aeroporto_destino,
                          'status', s.status)
                      ORDER BY v.datahora_estimado_partida)
               FROM voo v
               LEFT JOIN vw_status_atual_voo s
                      ON s.cod_voo = v.cod_voo
                     AND s.datahora_estimado_partida = v.datahora_estimado_partida
               WHERE v.cod_aeronave = p_cod_aeronave
                 AND v.datahora_estimado_partida >= v_inicio
                 AND COALESCE(s.status, '') <> 'cancelado'
           ), '[]'::jsonb)
    FROM manutencao_aeronave ma
    WHERE ma.cod_manutencao = v_cod;
END;
$$;

-- Encerra a manutenção em aberto: grava data_fim, a duração em dias de
-- calendário (contagem inclusiva) e o status em_operacao.
DROP FUNCTION IF EXISTS fn_encerrar_manutencao(INTEGER, TIMESTAMP);
CREATE FUNCTION fn_encerrar_manutencao(
    p_cod_aeronave INTEGER,
    p_data_fim     TIMESTAMP DEFAULT NULL
)
RETURNS TABLE (
    cod_manutencao  INTEGER,
    cod_aeronave    INTEGER,
    tipo_manutencao VARCHAR,
    descricao       VARCHAR,
    data_inicio     TIMESTAMP,
    data_fim        TIMESTAMP,
    duracao_dias    INTEGER,
    status_atual    VARCHAR
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_fim    TIMESTAMP := COALESCE(p_data_fim, LOCALTIMESTAMP(0));
    v_aberta manutencao_aeronave%ROWTYPE;
    v_ultimo TIMESTAMP;
BEGIN
    PERFORM 1 FROM aeronaves a WHERE a.cod_aeronave = p_cod_aeronave FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeronave % não encontrada.', p_cod_aeronave USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_aberta
    FROM manutencao_aeronave ma
    WHERE ma.cod_aeronave = p_cod_aeronave AND ma.data_fim IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeronave % não possui manutenção em aberto.', p_cod_aeronave USING ERRCODE = 'P0001';
    END IF;
    IF v_fim < v_aberta.data_inicio THEN
        RAISE EXCEPTION 'O fim da manutenção (%) não pode ser anterior ao início (%).',
            to_char(v_fim, 'DD/MM/YYYY HH24:MI'), to_char(v_aberta.data_inicio, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.datahora INTO v_ultimo
    FROM vw_status_atual_aeronave s
    WHERE s.cod_aeronave = p_cod_aeronave;
    IF v_ultimo IS NOT NULL AND v_fim < v_ultimo THEN
        RAISE EXCEPTION 'O fim da manutenção (%) não pode ser anterior ao último status da aeronave (%).',
            to_char(v_fim, 'DD/MM/YYYY HH24:MI'), to_char(v_ultimo, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE manutencao_aeronave ma
    SET data_fim = v_fim,
        duracao_dias = v_fim::date - ma.data_inicio::date + 1
    WHERE ma.cod_manutencao = v_aberta.cod_manutencao;

    INSERT INTO status_aeronave (cod_aeronave, status, datahora)
    VALUES (p_cod_aeronave, 'em_operacao', v_fim);

    RETURN QUERY
    SELECT ma.cod_manutencao, ma.cod_aeronave, ma.tipo_manutencao, ma.descricao,
           ma.data_inicio, ma.data_fim, ma.duracao_dias, 'em_operacao'::varchar
    FROM manutencao_aeronave ma
    WHERE ma.cod_manutencao = v_aberta.cod_manutencao;
END;
$$;

-- Altera o status da aeronave sem abrir manutenção (em_operacao, indisponivel ou
-- fora_de_servico). em_manutencao só é definido por fn_iniciar_manutencao, e a
-- volta para em_operacao com manutenção aberta exige fn_encerrar_manutencao.
DROP FUNCTION IF EXISTS fn_atualizar_status_aeronave(INTEGER, VARCHAR, TIMESTAMP);
CREATE FUNCTION fn_atualizar_status_aeronave(
    p_cod_aeronave INTEGER,
    p_status       VARCHAR,
    p_datahora     TIMESTAMP DEFAULT NULL
)
RETURNS TABLE (
    cod_status_aeronave INTEGER,
    cod_aeronave        INTEGER,
    status              VARCHAR,
    datahora            TIMESTAMP
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_status   VARCHAR := NULLIF(TRIM(p_status), '');
    v_datahora TIMESTAMP := COALESCE(p_datahora, LOCALTIMESTAMP(0));
    v_atual    VARCHAR;
    v_ultimo   TIMESTAMP;
    v_cod      INTEGER;
BEGIN
    PERFORM 1 FROM aeronaves a WHERE a.cod_aeronave = p_cod_aeronave FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeronave % não encontrada.', p_cod_aeronave USING ERRCODE = 'P0001';
    END IF;
    IF v_status = 'em_manutencao' THEN
        RAISE EXCEPTION 'Para colocar a aeronave em manutenção, use "Iniciar manutenção".' USING ERRCODE = 'P0001';
    END IF;
    IF v_status IS NULL OR v_status NOT IN ('em_operacao', 'indisponivel', 'fora_de_servico') THEN
        RAISE EXCEPTION 'Status de aeronave inválido: %.', COALESCE(p_status, '(vazio)') USING ERRCODE = 'P0001';
    END IF;
    IF v_status = 'em_operacao' AND EXISTS (
        SELECT 1 FROM manutencao_aeronave ma
        WHERE ma.cod_aeronave = p_cod_aeronave AND ma.data_fim IS NULL
    ) THEN
        RAISE EXCEPTION 'Aeronave % tem manutenção em aberto: use "Encerrar manutenção" para liberá-la.',
            p_cod_aeronave USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status, s.datahora INTO v_atual, v_ultimo
    FROM vw_status_atual_aeronave s
    WHERE s.cod_aeronave = p_cod_aeronave;
    IF v_atual = v_status THEN
        RAISE EXCEPTION 'Aeronave % já está %.', p_cod_aeronave, fn_rotulo_status(v_status) USING ERRCODE = 'P0001';
    END IF;
    IF v_ultimo IS NOT NULL AND v_datahora < v_ultimo THEN
        RAISE EXCEPTION 'O horário (%) não pode ser anterior ao último status da aeronave (%).',
            to_char(v_datahora, 'DD/MM/YYYY HH24:MI'), to_char(v_ultimo, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO status_aeronave (cod_aeronave, status, datahora)
    VALUES (p_cod_aeronave, v_status, v_datahora)
    RETURNING status_aeronave.cod_status_aeronave INTO v_cod;

    RETURN QUERY
    SELECT sa.cod_status_aeronave, sa.cod_aeronave, sa.status, sa.datahora
    FROM status_aeronave sa
    WHERE sa.cod_status_aeronave = v_cod;
END;
$$;

-- ---------------------------------------------------------------------------
-- RF15: inclusão de passageiro em voo (specs/05-passageiros-checkin-bagagem.md)
-- ---------------------------------------------------------------------------

-- Registra uma reserva sem assento; a atribuição é feita durante o check-in.
-- O bloqueio do voo serializa inclusões concorrentes e protege o limite de assentos.
DROP FUNCTION IF EXISTS fn_adicionar_passageiro_voo(INTEGER, INTEGER, TIMESTAMP);
CREATE FUNCTION fn_adicionar_passageiro_voo(
    p_cod_passageiro INTEGER,
    p_cod_voo        INTEGER,
    p_partida        TIMESTAMP
)
RETURNS TABLE (
    cod_passageiro            INTEGER,
    nome                      VARCHAR(150),
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    assento                   VARCHAR(10),
    status                    VARCHAR(30)
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_voo             voo%ROWTYPE;
    v_status_voo      VARCHAR;
    v_status_reserva  VARCHAR;
    v_qtd_assentos    INTEGER;
    v_reservas_ativas INTEGER;
BEGIN
    SELECT * INTO v_voo
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status INTO v_status_voo
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    v_status_voo := COALESCE(v_status_voo, 'programado');
    IF v_status_voo NOT IN ('programado', 'atrasado') OR v_voo.datahora_partida IS NOT NULL THEN
        RAISE EXCEPTION 'Não é possível adicionar passageiros: voo %.', fn_rotulo_status(v_status_voo)
            USING ERRCODE = 'P0001';
    END IF;

    PERFORM 1 FROM passageiros ps WHERE ps.cod_passageiro = p_cod_passageiro;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Passageiro % não encontrado.', p_cod_passageiro USING ERRCODE = 'P0001';
    END IF;

    SELECT pv.status INTO v_status_reserva
    FROM passageiro_voo pv
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;
    IF FOUND THEN
        RAISE EXCEPTION 'Passageiro % já possui registro neste voo (status: %).',
            p_cod_passageiro, fn_rotulo_status(v_status_reserva) USING ERRCODE = 'P0001';
    END IF;

    SELECT m.qtd_assentos INTO v_qtd_assentos
    FROM aeronaves a
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    WHERE a.cod_aeronave = v_voo.cod_aeronave;

    SELECT COUNT(*) INTO v_reservas_ativas
    FROM passageiro_voo pv
    WHERE pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida
      AND pv.status <> 'cancelado';
    IF v_reservas_ativas >= v_qtd_assentos THEN
        RAISE EXCEPTION 'Voo lotado.' USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO passageiro_voo (
        cod_passageiro, cod_voo, datahora_estimado_partida, assento, status
    ) VALUES (
        p_cod_passageiro, p_cod_voo, p_partida, NULL, 'comprado'
    );

    RETURN QUERY
    SELECT ps.cod_passageiro, ps.nome, p_cod_voo, p_partida, NULL::VARCHAR(10), 'comprado'::VARCHAR(30)
    FROM passageiros ps
    WHERE ps.cod_passageiro = p_cod_passageiro;
END;
$$;

-- ---------------------------------------------------------------------------
-- RF13: check-in com atribuição de assento (specs/05-passageiros-checkin-bagagem.md)
-- ---------------------------------------------------------------------------

-- Normaliza o assento digitado: maiúsculas e fileira com 2 dígitos ("8a" -> "08A").
-- Texto vazio vira NULL; um formato não reconhecido é devolvido em maiúsculas
-- (e depois recusado por não existir no layout).
DROP FUNCTION IF EXISTS fn_normalizar_assento(VARCHAR);
CREATE FUNCTION fn_normalizar_assento(p_assento VARCHAR)
RETURNS VARCHAR
LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
               WHEN NULLIF(TRIM(p_assento), '') IS NULL THEN NULL
               WHEN UPPER(TRIM(p_assento)) ~ '^[0-9]{1,2}[A-Z]$'
                   THEN lpad(substring(UPPER(TRIM(p_assento)) FROM '^([0-9]{1,2})'), 2, '0')
                        || right(UPPER(TRIM(p_assento)), 1)
               ELSE UPPER(TRIM(p_assento))
           END::varchar
$$;

-- Realiza o check-in do passageiro no voo e devolve o cartão de embarque.
-- A linha do voo é travada (FOR UPDATE) para serializar a escolha de assentos:
-- duas chamadas simultâneas nunca recebem o mesmo assento.
DROP FUNCTION IF EXISTS fn_realizar_checkin(INTEGER, INTEGER, TIMESTAMP, VARCHAR);
CREATE FUNCTION fn_realizar_checkin(
    p_cod_passageiro INTEGER,
    p_cod_voo        INTEGER,
    p_partida        TIMESTAMP,
    p_assento        VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    cod_passageiro            INTEGER,
    nome                      VARCHAR,
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    origem                    VARCHAR,
    destino                   VARCHAR,
    assento                   VARCHAR,
    datahora_checkin          TIMESTAMP,
    datahora_embarque         TIMESTAMP
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    -- Janela de check-in (decisão 5 do README das specs): desabilitada por padrão.
    -- Quando ativa, o check-in só é aceito entre 48 h e 1 h antes da partida.
    c_janela_ativa CONSTANT BOOLEAN := false;
    v_voo          voo%ROWTYPE;
    v_status_voo   VARCHAR;
    v_reserva      passageiro_voo%ROWTYPE;
    v_qtd          INTEGER;
    v_assento      VARCHAR := fn_normalizar_assento(p_assento);
BEGIN
    SELECT * INTO v_voo
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status INTO v_status_voo
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    IF COALESCE(v_status_voo, 'programado') NOT IN ('programado', 'atrasado') THEN
        RAISE EXCEPTION 'Check-in indisponível: voo %.', fn_rotulo_status(v_status_voo) USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_reserva
    FROM passageiro_voo pv
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Passageiro % não possui reserva no voo %.', p_cod_passageiro, p_cod_voo USING ERRCODE = 'P0001';
    END IF;

    CASE v_reserva.status
        WHEN 'realizou_checkin' THEN
            RAISE EXCEPTION 'Passageiro %: check-in já realizado neste voo.', p_cod_passageiro USING ERRCODE = 'P0001';
        WHEN 'embarcou' THEN
            RAISE EXCEPTION 'Passageiro % já embarcou neste voo.', p_cod_passageiro USING ERRCODE = 'P0001';
        WHEN 'no_show' THEN
            RAISE EXCEPTION 'Passageiro % foi marcado como no-show neste voo.', p_cod_passageiro USING ERRCODE = 'P0001';
        WHEN 'cancelado' THEN
            RAISE EXCEPTION 'A reserva do passageiro % neste voo está cancelada.', p_cod_passageiro USING ERRCODE = 'P0001';
        ELSE
            NULL;
    END CASE;

    IF c_janela_ativa AND NOT (LOCALTIMESTAMP BETWEEN p_partida - INTERVAL '48 hours'
                                                  AND p_partida - INTERVAL '1 hour') THEN
        RAISE EXCEPTION 'Check-in disponível somente entre 48 h e 1 h antes da partida.' USING ERRCODE = 'P0001';
    END IF;

    SELECT m.qtd_assentos INTO v_qtd
    FROM aeronaves a
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    WHERE a.cod_aeronave = v_voo.cod_aeronave;

    IF v_assento IS NOT NULL THEN
        -- Assento escolhido: precisa existir no layout e estar livre (ou já ser do passageiro).
        IF NOT EXISTS (SELECT 1 FROM fn_layout_assentos(v_qtd) l WHERE l.assento = v_assento) THEN
            RAISE EXCEPTION 'Assento % não existe nesta aeronave (% assentos, 6 por fileira, A a F).', v_assento, v_qtd
                USING ERRCODE = 'P0001';
        END IF;
        IF EXISTS (
            SELECT 1 FROM passageiro_voo pv
            WHERE pv.cod_voo = p_cod_voo
              AND pv.datahora_estimado_partida = p_partida
              AND pv.assento = v_assento
              AND pv.status <> 'cancelado'
              AND pv.cod_passageiro <> p_cod_passageiro
        ) THEN
            RAISE EXCEPTION 'Assento % ocupado.', v_assento USING ERRCODE = 'P0001';
        END IF;
    ELSIF v_reserva.assento IS NOT NULL
          AND EXISTS (SELECT 1 FROM fn_layout_assentos(v_qtd) l WHERE l.assento = v_reserva.assento)
          AND NOT EXISTS (
              SELECT 1 FROM passageiro_voo pv
              WHERE pv.cod_voo = p_cod_voo
                AND pv.datahora_estimado_partida = p_partida
                AND pv.assento = v_reserva.assento
                AND pv.status <> 'cancelado'
                AND pv.cod_passageiro <> p_cod_passageiro
          ) THEN
        -- Sem assento informado: mantém o assento já atribuído, se válido.
        v_assento := v_reserva.assento;
    ELSE
        -- Sorteia um assento livre.
        SELECT l.assento INTO v_assento
        FROM fn_layout_assentos(v_qtd) l
        WHERE NOT EXISTS (
            SELECT 1 FROM passageiro_voo pv
            WHERE pv.cod_voo = p_cod_voo
              AND pv.datahora_estimado_partida = p_partida
              AND pv.assento = l.assento
              AND pv.status <> 'cancelado'
        )
        ORDER BY random()
        LIMIT 1;
        IF v_assento IS NULL THEN
            RAISE EXCEPTION 'Voo lotado.' USING ERRCODE = 'P0001';
        END IF;
    END IF;

    UPDATE passageiro_voo pv
    SET assento = v_assento,
        datahora_checkin = LOCALTIMESTAMP(0),
        status = 'realizou_checkin'
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;

    RETURN QUERY
    SELECT ps.cod_passageiro,
           ps.nome,
           v.cod_voo,
           v.datahora_estimado_partida,
           v.cod_aeroporto_origem::varchar,
           v.cod_aeroporto_destino::varchar,
           pv.assento,
           pv.datahora_checkin,
           v.datahora_embarque
    FROM passageiro_voo pv
    JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
    JOIN voo v
      ON v.cod_voo = pv.cod_voo
     AND v.datahora_estimado_partida = pv.datahora_estimado_partida
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;
END;
$$;

-- ---------------------------------------------------------------------------
-- RF14: despacho de bagagem com etiqueta e comprovante
-- ---------------------------------------------------------------------------

-- Comprovante de uma bagagem (também usado para reimpressão).
DROP FUNCTION IF EXISTS fn_comprovante_bagagem(VARCHAR);
CREATE FUNCTION fn_comprovante_bagagem(p_etiqueta VARCHAR)
RETURNS TABLE (
    etiqueta                  VARCHAR,
    cod_passageiro            INTEGER,
    nome                      VARCHAR,
    cpf_mascarado             VARCHAR,
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    origem                    VARCHAR,
    destino                   VARCHAR,
    assento                   VARCHAR,
    peso                      NUMERIC,
    status                    VARCHAR,
    datahora_registro         TIMESTAMP,
    total_bagagens            INTEGER
)
LANGUAGE sql STABLE AS $$
    SELECT b.etiqueta::varchar,
           ps.cod_passageiro,
           ps.nome::varchar,
           ('***.***.***-' || right(ps.cpf, 2))::varchar,
           v.cod_voo,
           v.datahora_estimado_partida,
           v.cod_aeroporto_origem::varchar,
           v.cod_aeroporto_destino::varchar,
           pv.assento::varchar,
           b.peso::numeric,
           b.status::varchar,
           b.datahora_registro,
           (SELECT COUNT(*)
            FROM bagagem b2
            WHERE b2.cod_passageiro = b.cod_passageiro
              AND b2.cod_voo = b.cod_voo
              AND b2.datahora_estimado_partida = b.datahora_estimado_partida)::integer
    FROM bagagem b
    JOIN passageiros ps ON ps.cod_passageiro = b.cod_passageiro
    JOIN voo v
      ON v.cod_voo = b.cod_voo
     AND v.datahora_estimado_partida = b.datahora_estimado_partida
    LEFT JOIN passageiro_voo pv
           ON pv.cod_passageiro = b.cod_passageiro
          AND pv.cod_voo = b.cod_voo
          AND pv.datahora_estimado_partida = b.datahora_estimado_partida
    WHERE b.etiqueta = UPPER(TRIM(p_etiqueta))
$$;

-- Despacha uma bagagem do passageiro (com check-in feito) no voo, gera a etiqueta
-- BAG-<passageiro>-<NN> (maior sufixo já usado pelo passageiro + 1) e devolve o
-- comprovante.
DROP FUNCTION IF EXISTS fn_despachar_bagagem(INTEGER, INTEGER, TIMESTAMP, NUMERIC);
CREATE FUNCTION fn_despachar_bagagem(
    p_cod_passageiro INTEGER,
    p_cod_voo        INTEGER,
    p_partida        TIMESTAMP,
    p_peso           NUMERIC
)
RETURNS TABLE (
    etiqueta                  VARCHAR,
    cod_passageiro            INTEGER,
    nome                      VARCHAR,
    cpf_mascarado             VARCHAR,
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    origem                    VARCHAR,
    destino                   VARCHAR,
    assento                   VARCHAR,
    peso                      NUMERIC,
    status                    VARCHAR,
    datahora_registro         TIMESTAMP,
    total_bagagens            INTEGER
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    -- Regras numéricas (decisão 5 do README das specs).
    c_peso_maximo     CONSTANT NUMERIC := 32;
    c_verificar_carga CONSTANT BOOLEAN := true;
    v_voo        voo%ROWTYPE;
    v_status_voo VARCHAR;
    v_reserva    passageiro_voo%ROWTYPE;
    v_capacidade NUMERIC;
    v_carga      NUMERIC;
    v_sequencia  INTEGER;
    v_etiqueta   VARCHAR;
BEGIN
    SELECT * INTO v_voo
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status INTO v_status_voo
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    IF COALESCE(v_status_voo, 'programado') NOT IN ('programado', 'atrasado') THEN
        RAISE EXCEPTION 'Despacho de bagagem indisponível: voo %.', fn_rotulo_status(v_status_voo) USING ERRCODE = 'P0001';
    END IF;
    IF v_voo.datahora_partida IS NOT NULL THEN
        RAISE EXCEPTION 'Despacho de bagagem indisponível: o voo já decolou.' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_reserva
    FROM passageiro_voo pv
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Passageiro % não possui reserva no voo %.', p_cod_passageiro, p_cod_voo USING ERRCODE = 'P0001';
    END IF;

    CASE v_reserva.status
        WHEN 'comprado' THEN
            RAISE EXCEPTION 'Passageiro %: check-in necessário antes do despacho de bagagem.', p_cod_passageiro
                USING ERRCODE = 'P0001';
        WHEN 'embarcou' THEN
            RAISE EXCEPTION 'Passageiro % já embarcou: não é possível despachar bagagem.', p_cod_passageiro
                USING ERRCODE = 'P0001';
        WHEN 'no_show' THEN
            RAISE EXCEPTION 'Passageiro % foi marcado como no-show neste voo.', p_cod_passageiro USING ERRCODE = 'P0001';
        WHEN 'cancelado' THEN
            RAISE EXCEPTION 'A reserva do passageiro % neste voo está cancelada.', p_cod_passageiro USING ERRCODE = 'P0001';
        ELSE
            NULL;
    END CASE;

    IF p_peso IS NULL OR p_peso <= 0 OR p_peso > c_peso_maximo THEN
        RAISE EXCEPTION 'Peso inválido: informe um valor maior que 0 e de até % kg.', c_peso_maximo USING ERRCODE = 'P0001';
    END IF;

    IF c_verificar_carga THEN
        SELECT m.capacidade_carga INTO v_capacidade
        FROM aeronaves a
        JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
        WHERE a.cod_aeronave = v_voo.cod_aeronave;

        SELECT COALESCE(SUM(b.peso), 0) INTO v_carga
        FROM bagagem b
        WHERE b.cod_voo = p_cod_voo AND b.datahora_estimado_partida = p_partida;

        IF v_carga + p_peso > v_capacidade THEN
            RAISE EXCEPTION 'Capacidade de carga do voo excedida (% kg despachados de % kg).', v_carga, v_capacidade
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    -- Serializa a numeração das etiquetas do passageiro (que pode despachar em
    -- outros voos ao mesmo tempo).
    PERFORM 1 FROM passageiros ps WHERE ps.cod_passageiro = p_cod_passageiro FOR UPDATE;

    SELECT COALESCE(MAX(CAST(substring(b.etiqueta FROM '^BAG-[0-9]+-([0-9]+)$') AS INTEGER)), 0) + 1
    INTO v_sequencia
    FROM bagagem b
    WHERE b.etiqueta LIKE 'BAG-' || p_cod_passageiro || '-%';

    v_etiqueta := 'BAG-' || p_cod_passageiro || '-'
                  || lpad(v_sequencia::text, GREATEST(2, length(v_sequencia::text)), '0');

    INSERT INTO bagagem (etiqueta, cod_passageiro, cod_voo, datahora_estimado_partida, peso, status, datahora_registro)
    VALUES (v_etiqueta, p_cod_passageiro, p_cod_voo, p_partida, p_peso, 'despachada', LOCALTIMESTAMP(0));

    RETURN QUERY SELECT * FROM fn_comprovante_bagagem(v_etiqueta);
END;
$$;

-- ---------------------------------------------------------------------------
-- RF08: cancelamento de voo (specs/03-voos-operacao.md)
-- ---------------------------------------------------------------------------

-- Cancela um voo programado ou atrasado: registra o status "cancelado" com o
-- motivo, cancela as reservas ainda ativas (comprado ou com check-in) e devolve
-- as bagagens do voo que precisam de tratamento manual.
DROP FUNCTION IF EXISTS fn_cancelar_voo(INTEGER, TIMESTAMP, VARCHAR, TIMESTAMP);
CREATE FUNCTION fn_cancelar_voo(
    p_cod_voo  INTEGER,
    p_partida  TIMESTAMP,
    p_motivo   VARCHAR,
    p_datahora TIMESTAMP DEFAULT NULL
)
RETURNS TABLE (
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    passageiros_afetados      INTEGER,
    bagagens_pendentes        VARCHAR[]
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_motivo   VARCHAR := NULLIF(TRIM(p_motivo), '');
    v_datahora TIMESTAMP := COALESCE(p_datahora, LOCALTIMESTAMP(0));
    v_status   VARCHAR;
    v_ultimo   TIMESTAMP;
    v_afetados INTEGER;
BEGIN
    PERFORM 1
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status, s.datahora INTO v_status, v_ultimo
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    IF COALESCE(v_status, 'programado') NOT IN ('programado', 'atrasado') THEN
        RAISE EXCEPTION 'Voo % não pode ser cancelado: está %.', p_cod_voo, fn_rotulo_status(v_status)
            USING ERRCODE = 'P0001';
    END IF;
    IF v_motivo IS NULL THEN
        RAISE EXCEPTION 'Informe o motivo do cancelamento.' USING ERRCODE = 'P0001';
    END IF;
    IF v_ultimo IS NOT NULL AND v_datahora < v_ultimo THEN
        RAISE EXCEPTION 'O horário do cancelamento (%) não pode ser anterior ao último status do voo (%).',
            to_char(v_datahora, 'DD/MM/YYYY HH24:MI'), to_char(v_ultimo, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO status_voo (cod_voo, datahora_estimado_partida, status, datahora, descricao)
    VALUES (p_cod_voo, p_partida, 'cancelado', v_datahora, v_motivo);

    UPDATE passageiro_voo pv
    SET status = 'cancelado'
    WHERE pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida
      AND pv.status IN ('comprado', 'realizou_checkin');
    GET DIAGNOSTICS v_afetados = ROW_COUNT;

    -- Bagagens não mudam de status (não existe "cancelada" em bagagem): são
    -- listadas para tratamento manual.
    RETURN QUERY
    SELECT p_cod_voo,
           p_partida,
           v_afetados,
           COALESCE((
               SELECT array_agg(b.etiqueta::varchar ORDER BY b.etiqueta)
               FROM bagagem b
               WHERE b.cod_voo = p_cod_voo
                 AND b.datahora_estimado_partida = p_partida
                 AND b.status IN ('registrada', 'despachada')
           ), ARRAY[]::varchar[]);
END;
$$;

-- ---------------------------------------------------------------------------
-- RF06: horários de embarque, decolagem e pouso (specs/03-voos-operacao.md)
-- ---------------------------------------------------------------------------

-- Registra um evento do voo:
--   embarque  (voo programado/atrasado): grava voo.datahora_embarque; o status não muda;
--   decolagem (voo programado/atrasado, sem partida real): grava datahora_partida,
--             registra o status em_voo e marca como no_show as reservas que não
--             embarcaram (comprado ou realizou_checkin);
--   pouso     (voo em_voo, depois da decolagem): grava datahora_chegada e registra
--             o status concluido.
-- Devolve o voo atualizado com o status atual e quantas reservas viraram no_show.
DROP FUNCTION IF EXISTS fn_registrar_evento_voo(INTEGER, TIMESTAMP, VARCHAR, TIMESTAMP, VARCHAR);
CREATE FUNCTION fn_registrar_evento_voo(
    p_cod_voo   INTEGER,
    p_partida   TIMESTAMP,
    p_evento    VARCHAR,
    p_datahora  TIMESTAMP DEFAULT NULL,
    p_descricao VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    datahora_estimado_chegada TIMESTAMP,
    datahora_embarque         TIMESTAMP,
    datahora_partida          TIMESTAMP,
    datahora_chegada          TIMESTAMP,
    status_atual              VARCHAR,
    passageiros_no_show       INTEGER
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_evento    VARCHAR := LOWER(TRIM(p_evento));
    v_datahora  TIMESTAMP := COALESCE(p_datahora, LOCALTIMESTAMP(0));
    v_descricao VARCHAR := NULLIF(TRIM(p_descricao), '');
    v_voo       voo%ROWTYPE;
    v_status    VARCHAR;
    v_ultimo    TIMESTAMP;
    v_no_show   INTEGER := 0;
BEGIN
    SELECT * INTO v_voo
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status, s.datahora INTO v_status, v_ultimo
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    v_status := COALESCE(v_status, 'programado');

    -- Eventos que registram status não podem ficar antes do último registro.
    IF v_evento IN ('decolagem', 'pouso') AND v_ultimo IS NOT NULL AND v_datahora < v_ultimo THEN
        RAISE EXCEPTION 'O horário informado (%) não pode ser anterior ao último status do voo (%).',
            to_char(v_datahora, 'DD/MM/YYYY HH24:MI'), to_char(v_ultimo, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    CASE v_evento
        WHEN 'embarque' THEN
            IF v_status NOT IN ('programado', 'atrasado') THEN
                RAISE EXCEPTION 'Embarque indisponível: voo %.', fn_rotulo_status(v_status) USING ERRCODE = 'P0001';
            END IF;
            IF v_voo.datahora_embarque IS NOT NULL THEN
                RAISE EXCEPTION 'O embarque do voo % já foi registrado em %.',
                    p_cod_voo, to_char(v_voo.datahora_embarque, 'DD/MM/YYYY HH24:MI') USING ERRCODE = 'P0001';
            END IF;
            UPDATE voo v
            SET datahora_embarque = v_datahora
            WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida;

        WHEN 'decolagem' THEN
            IF v_status NOT IN ('programado', 'atrasado') THEN
                RAISE EXCEPTION 'Decolagem indisponível: voo %.', fn_rotulo_status(v_status) USING ERRCODE = 'P0001';
            END IF;
            IF v_voo.datahora_partida IS NOT NULL THEN
                RAISE EXCEPTION 'A decolagem do voo % já foi registrada em %.',
                    p_cod_voo, to_char(v_voo.datahora_partida, 'DD/MM/YYYY HH24:MI') USING ERRCODE = 'P0001';
            END IF;
            IF v_voo.datahora_embarque IS NOT NULL AND v_datahora < v_voo.datahora_embarque THEN
                RAISE EXCEPTION 'A decolagem (%) não pode ser anterior ao embarque (%).',
                    to_char(v_datahora, 'DD/MM/YYYY HH24:MI'), to_char(v_voo.datahora_embarque, 'DD/MM/YYYY HH24:MI')
                    USING ERRCODE = 'P0001';
            END IF;
            UPDATE voo v
            SET datahora_partida = v_datahora
            WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida;
            INSERT INTO status_voo (cod_voo, datahora_estimado_partida, status, datahora, descricao)
            VALUES (p_cod_voo, p_partida, 'em_voo', v_datahora, COALESCE(v_descricao, 'Decolagem registrada'));
            UPDATE passageiro_voo pv
            SET status = 'no_show'
            WHERE pv.cod_voo = p_cod_voo
              AND pv.datahora_estimado_partida = p_partida
              AND pv.status IN ('comprado', 'realizou_checkin');
            GET DIAGNOSTICS v_no_show = ROW_COUNT;

        WHEN 'pouso' THEN
            IF v_status <> 'em_voo' THEN
                RAISE EXCEPTION 'Pouso indisponível: voo %.', fn_rotulo_status(v_status) USING ERRCODE = 'P0001';
            END IF;
            IF v_voo.datahora_partida IS NOT NULL AND v_datahora <= v_voo.datahora_partida THEN
                RAISE EXCEPTION 'O pouso (%) precisa ser posterior à decolagem (%).',
                    to_char(v_datahora, 'DD/MM/YYYY HH24:MI'), to_char(v_voo.datahora_partida, 'DD/MM/YYYY HH24:MI')
                    USING ERRCODE = 'P0001';
            END IF;
            UPDATE voo v
            SET datahora_chegada = v_datahora
            WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida;
            INSERT INTO status_voo (cod_voo, datahora_estimado_partida, status, datahora, descricao)
            VALUES (p_cod_voo, p_partida, 'concluido', v_datahora, COALESCE(v_descricao, 'Pouso registrado'));

        ELSE
            RAISE EXCEPTION 'Evento inválido: %. Use embarque, decolagem ou pouso.', COALESCE(p_evento, '(vazio)')
                USING ERRCODE = 'P0001';
    END CASE;

    RETURN QUERY
    SELECT v.cod_voo,
           v.datahora_estimado_partida,
           v.datahora_estimado_chegada,
           v.datahora_embarque,
           v.datahora_partida,
           v.datahora_chegada,
           s.status::varchar,
           v_no_show
    FROM voo v
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida;
END;
$$;

-- Embarque de um passageiro: muda a reserva de realizou_checkin para embarcou.
-- Quem só comprou precisa fazer check-in antes.
DROP FUNCTION IF EXISTS fn_embarcar_passageiro(INTEGER, INTEGER, TIMESTAMP);
CREATE FUNCTION fn_embarcar_passageiro(
    p_cod_passageiro INTEGER,
    p_cod_voo        INTEGER,
    p_partida        TIMESTAMP
)
RETURNS TABLE (
    cod_passageiro            INTEGER,
    nome                      VARCHAR,
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    assento                   VARCHAR,
    status                    VARCHAR
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_voo     voo%ROWTYPE;
    v_status  VARCHAR;
    v_reserva passageiro_voo%ROWTYPE;
BEGIN
    SELECT * INTO v_voo
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status INTO v_status
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    IF COALESCE(v_status, 'programado') NOT IN ('programado', 'atrasado') OR v_voo.datahora_partida IS NOT NULL THEN
        RAISE EXCEPTION 'Embarque indisponível: voo %.', fn_rotulo_status(COALESCE(v_status, 'em_voo')) USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_reserva
    FROM passageiro_voo pv
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Passageiro % não possui reserva no voo %.', p_cod_passageiro, p_cod_voo USING ERRCODE = 'P0001';
    END IF;

    CASE v_reserva.status
        WHEN 'comprado' THEN
            RAISE EXCEPTION 'Passageiro %: check-in necessário antes do embarque.', p_cod_passageiro USING ERRCODE = 'P0001';
        WHEN 'embarcou' THEN
            RAISE EXCEPTION 'Passageiro % já embarcou neste voo.', p_cod_passageiro USING ERRCODE = 'P0001';
        WHEN 'no_show' THEN
            RAISE EXCEPTION 'Passageiro % foi marcado como no-show neste voo.', p_cod_passageiro USING ERRCODE = 'P0001';
        WHEN 'cancelado' THEN
            RAISE EXCEPTION 'A reserva do passageiro % neste voo está cancelada.', p_cod_passageiro USING ERRCODE = 'P0001';
        ELSE
            NULL;
    END CASE;

    UPDATE passageiro_voo pv
    SET status = 'embarcou'
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;

    RETURN QUERY
    SELECT pv.cod_passageiro, ps.nome, pv.cod_voo, pv.datahora_estimado_partida, pv.assento, pv.status
    FROM passageiro_voo pv
    JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
    WHERE pv.cod_passageiro = p_cod_passageiro
      AND pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida;
END;
$$;

-- ---------------------------------------------------------------------------
-- RF05: status operacional do voo (specs/03-voos-operacao.md)
-- ---------------------------------------------------------------------------

-- Máquina de estados do voo:
--   programado -> atrasado, em_voo, cancelado
--   atrasado   -> atrasado (nova previsão), em_voo, cancelado
--   em_voo     -> concluido
--   concluido e cancelado são finais.
DROP FUNCTION IF EXISTS fn_transicao_voo_permitida(VARCHAR, VARCHAR);
CREATE FUNCTION fn_transicao_voo_permitida(p_atual VARCHAR, p_novo VARCHAR)
RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE((p_atual, p_novo) IN (
        ('programado', 'atrasado'),
        ('programado', 'em_voo'),
        ('programado', 'cancelado'),
        ('atrasado',   'atrasado'),
        ('atrasado',   'em_voo'),
        ('atrasado',   'cancelado'),
        ('em_voo',     'concluido')
    ), false)
$$;

-- Registra um novo status para o voo, respeitando a máquina de estados.
-- em_voo e concluido têm o mesmo efeito de registrar a decolagem e o pouso
-- (RF06); cancelado delega para fn_cancelar_voo (RF08, descrição = motivo).
-- O datahora_estimado_partida não muda num atraso: a nova previsão vai na
-- descrição. Devolve o registro de status inserido.
DROP FUNCTION IF EXISTS fn_atualizar_status_voo(INTEGER, TIMESTAMP, VARCHAR, TIMESTAMP, VARCHAR);
CREATE FUNCTION fn_atualizar_status_voo(
    p_cod_voo     INTEGER,
    p_partida     TIMESTAMP,
    p_novo_status VARCHAR,
    p_datahora    TIMESTAMP DEFAULT NULL,
    p_descricao   VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    cod_status_voo            INTEGER,
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    status                    VARCHAR,
    datahora                  TIMESTAMP,
    descricao                 VARCHAR
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_novo      VARCHAR := LOWER(TRIM(p_novo_status));
    v_datahora  TIMESTAMP := COALESCE(p_datahora, LOCALTIMESTAMP(0));
    v_descricao VARCHAR := NULLIF(TRIM(p_descricao), '');
    v_atual     VARCHAR;
    v_ultimo    TIMESTAMP;
BEGIN
    PERFORM 1
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;
    IF v_novo IS NULL OR v_novo NOT IN ('programado', 'atrasado', 'cancelado', 'em_voo', 'concluido') THEN
        RAISE EXCEPTION 'Status de voo inválido: %.', COALESCE(p_novo_status, '(vazio)') USING ERRCODE = 'P0001';
    END IF;

    SELECT s.status, s.datahora INTO v_atual, v_ultimo
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    v_atual := COALESCE(v_atual, 'programado');

    IF NOT fn_transicao_voo_permitida(v_atual, v_novo) THEN
        RAISE EXCEPTION 'Transição de "%" para "%" não permitida.', v_atual, v_novo USING ERRCODE = 'P0001';
    END IF;
    IF v_ultimo IS NOT NULL AND v_datahora < v_ultimo THEN
        RAISE EXCEPTION 'O horário (%) não pode ser anterior ao último status do voo (%).',
            to_char(v_datahora, 'DD/MM/YYYY HH24:MI'), to_char(v_ultimo, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    CASE v_novo
        WHEN 'em_voo' THEN
            PERFORM * FROM fn_registrar_evento_voo(p_cod_voo, p_partida, 'decolagem', v_datahora, v_descricao);
        WHEN 'concluido' THEN
            PERFORM * FROM fn_registrar_evento_voo(p_cod_voo, p_partida, 'pouso', v_datahora, v_descricao);
        WHEN 'cancelado' THEN
            PERFORM * FROM fn_cancelar_voo(p_cod_voo, p_partida, v_descricao, v_datahora);
        ELSE
            INSERT INTO status_voo (cod_voo, datahora_estimado_partida, status, datahora, descricao)
            VALUES (p_cod_voo, p_partida, v_novo, v_datahora, v_descricao);
    END CASE;

    RETURN QUERY
    SELECT sv.cod_status_voo, sv.cod_voo, sv.datahora_estimado_partida, sv.status, sv.datahora, sv.descricao
    FROM status_voo sv
    WHERE sv.cod_voo = p_cod_voo AND sv.datahora_estimado_partida = p_partida
    ORDER BY sv.datahora DESC, sv.cod_status_voo DESC
    LIMIT 1;
END;
$$;

-- ---------------------------------------------------------------------------
-- RF04: troca da aeronave de um voo (specs/03-voos-operacao.md)
-- ---------------------------------------------------------------------------

-- Troca a aeronave do voo. Regras, cada uma com mensagem própria:
--   1. o voo está programado ou atrasado;
--   2. a nova aeronave existe e é diferente da atual;
--   3. o status atual da nova aeronave é em_operacao;
--   4. a nova aeronave não tem outro voo não cancelado sobreposto ao intervalo
--      estimado deste voo;
--   5. o modelo comporta os passageiros ativos (status <> 'cancelado');
--   6. a autonomia do modelo cobre a distância entre os aeroportos.
-- Passageiros cujo assento não existe no layout do novo modelo ficam sem
-- assento. Um registro de status repetindo o status atual guarda a troca no
-- histórico do voo.
DROP FUNCTION IF EXISTS fn_trocar_aeronave(INTEGER, TIMESTAMP, INTEGER, VARCHAR);
CREATE FUNCTION fn_trocar_aeronave(
    p_cod_voo       INTEGER,
    p_partida       TIMESTAMP,
    p_nova_aeronave INTEGER,
    p_motivo        VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    aeronave_anterior         INTEGER,
    aeronave_nova             INTEGER,
    assentos_liberados        INTEGER,
    status_atual              VARCHAR
)
LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
    v_motivo      VARCHAR := NULLIF(TRIM(p_motivo), '');
    v_voo         voo%ROWTYPE;
    v_status      VARCHAR;
    v_ultimo      TIMESTAMP;
    v_modelo      modelo_aeronave%ROWTYPE;
    v_status_nova VARCHAR;
    v_conflito    RECORD;
    v_ativos      INTEGER;
    v_distancia   NUMERIC;
    v_liberados   INTEGER := 0;
    v_datahora    TIMESTAMP;
BEGIN
    SELECT * INTO v_voo
    FROM voo v
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, to_char(p_partida, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    -- Regra 1
    SELECT s.status, s.datahora INTO v_status, v_ultimo
    FROM vw_status_atual_voo s
    WHERE s.cod_voo = p_cod_voo AND s.datahora_estimado_partida = p_partida;
    v_status := COALESCE(v_status, 'programado');
    IF v_status NOT IN ('programado', 'atrasado') THEN
        RAISE EXCEPTION 'Troca de aeronave não permitida: voo %.', fn_rotulo_status(v_status) USING ERRCODE = 'P0001';
    END IF;

    -- Regra 2
    IF p_nova_aeronave IS NULL OR p_nova_aeronave = v_voo.cod_aeronave THEN
        RAISE EXCEPTION 'A nova aeronave deve ser diferente da atual (%).', v_voo.cod_aeronave USING ERRCODE = 'P0001';
    END IF;
    SELECT m.* INTO v_modelo
    FROM aeronaves a
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    WHERE a.cod_aeronave = p_nova_aeronave
    FOR UPDATE OF a;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Aeronave % não encontrada.', p_nova_aeronave USING ERRCODE = 'P0001';
    END IF;

    -- Regra 3
    SELECT s.status INTO v_status_nova
    FROM vw_status_atual_aeronave s
    WHERE s.cod_aeronave = p_nova_aeronave;
    IF COALESCE(v_status_nova, '') <> 'em_operacao' THEN
        RAISE EXCEPTION 'Aeronave % está %: só aeronaves em operação podem assumir o voo.',
            p_nova_aeronave, fn_rotulo_status(v_status_nova) USING ERRCODE = 'P0001';
    END IF;

    -- Regra 4
    SELECT o.cod_voo, o.datahora_estimado_partida, o.datahora_estimado_chegada INTO v_conflito
    FROM voo o
    LEFT JOIN vw_status_atual_voo os
           ON os.cod_voo = o.cod_voo
          AND os.datahora_estimado_partida = o.datahora_estimado_partida
    WHERE o.cod_aeronave = p_nova_aeronave
      AND COALESCE(os.status, '') <> 'cancelado'
      AND o.datahora_estimado_partida < v_voo.datahora_estimado_chegada
      AND o.datahora_estimado_chegada > v_voo.datahora_estimado_partida
    ORDER BY o.datahora_estimado_partida
    LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Aeronave % já está alocada no voo % (% a %).',
            p_nova_aeronave, v_conflito.cod_voo,
            to_char(v_conflito.datahora_estimado_partida, 'DD/MM/YYYY HH24:MI'),
            to_char(v_conflito.datahora_estimado_chegada, 'DD/MM/YYYY HH24:MI')
            USING ERRCODE = 'P0001';
    END IF;

    -- Regra 5
    SELECT COUNT(*) INTO v_ativos
    FROM passageiro_voo pv
    WHERE pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida
      AND pv.status <> 'cancelado';
    IF v_ativos > v_modelo.qtd_assentos THEN
        RAISE EXCEPTION 'Capacidade insuficiente: a aeronave % tem % assentos para % passageiros ativos.',
            p_nova_aeronave, v_modelo.qtd_assentos, v_ativos USING ERRCODE = 'P0001';
    END IF;

    -- Regra 6
    v_distancia := fn_distancia_km(v_voo.cod_aeroporto_origem, v_voo.cod_aeroporto_destino);
    IF v_distancia > v_modelo.autonomia_km THEN
        RAISE EXCEPTION 'Autonomia insuficiente: a aeronave % alcança % km e a rota tem % km.',
            p_nova_aeronave, v_modelo.autonomia_km, v_distancia USING ERRCODE = 'P0001';
    END IF;

    UPDATE voo v
    SET cod_aeronave = p_nova_aeronave
    WHERE v.cod_voo = p_cod_voo AND v.datahora_estimado_partida = p_partida;

    UPDATE passageiro_voo pv
    SET assento = NULL
    WHERE pv.cod_voo = p_cod_voo
      AND pv.datahora_estimado_partida = p_partida
      AND pv.assento IS NOT NULL
      AND NOT EXISTS (
          SELECT 1 FROM fn_layout_assentos(v_modelo.qtd_assentos) l WHERE l.assento = pv.assento
      );
    GET DIAGNOSTICS v_liberados = ROW_COUNT;

    -- O registro da troca não pode ficar antes do último status (que continua o mesmo).
    v_datahora := GREATEST(LOCALTIMESTAMP(0), COALESCE(v_ultimo, LOCALTIMESTAMP(0)));
    INSERT INTO status_voo (cod_voo, datahora_estimado_partida, status, datahora, descricao)
    VALUES (p_cod_voo, p_partida, v_status, v_datahora,
            left('Aeronave alterada de ' || v_voo.cod_aeronave || ' para ' || p_nova_aeronave
                 || COALESCE(': ' || v_motivo, ''), 500));

    RETURN QUERY
    SELECT p_cod_voo, p_partida, v_voo.cod_aeronave, p_nova_aeronave, v_liberados, v_status;
END;
$$;

RESET client_min_messages;
