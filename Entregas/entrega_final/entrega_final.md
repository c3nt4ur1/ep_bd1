# ACH2004 - Bancos de Dados 1 - Entrega Final

**Sistema de operações de uma companhia aérea**

Profa. Patrícia Oliveira - EACH-USP - 2026

## 1. Identificação do grupo

| Nome | Nº USP |
| --- | --- |
| Gabriel Manhas Vieira | 16867240 |
| Adriano Naime Bonin | 16851013 |
| Erick Belleza Spina | 16984999 |
| Lucas de Jesus Carvalho | 15591300 |

## 2. Links do projeto

- **Repositório no GitHub:** <https://github.com/c3nt4ur1/ep_bd1>
  - O arquivo `README.md` na raiz do repositório traz todas as instruções para configurar o banco, executar o backend (Spring Boot) e o frontend (React + TypeScript), inclusive via Docker Compose.
- **Apresentação (vídeo ou slides):** <https://docs.google.com/presentation/d/1sGnOlgXT0R32FIklDluZ2fKMwuRXmhaR/edit?usp=sharing&ouid=115525732392748116257&rtpof=true&sd=true>

<div style="page-break-after: always;"></div>

## 3. Diagrama EER atualizado

Correção:

1 - Todas cardinalidades foram passadas para o formato correto (min, max).

2 - Alteração do nome de atributos das entidades: Modelo de Aeronave, Status da Aeronave, Status do Voo para maior. Dessa forma, conferindo maior compreenção ao diagrama.  

3 - Remoção do atributo derivado "duração em dias", na entidade Manutenção, a qual possuia "data de fim" e "data de início".

![Diagrama EER atualizado](./diagrama_eer.jpg)

<div style="page-break-after: always;"></div>

## 4. Esquema do BD relacional (projeto lógico)

![Esquema relacional](./esquema_relacional.png)

<div style="page-break-after: always;"></div>

## 5. Script de criação e população do BD

O banco usa **PostgreSQL 14 ou superior**. O banco é criado a partir do script `criacao_bd.sql` que possui a criação de todas as tabelas, views e functions. Já a inserção dos dados, como algumas consultas, são relatorios de periodos de dados, para os dados fazerem sentido foi necessário uma quantidade grande de dados, para isso foi criado um script chamado `populate_history.py` que gerou dados aleatórios para todas as tabelas, para fins de exposiçao foi colocado nesse documento um pedaços dos inserts gerados pelo script (truncando em 50 linhas por tabela), mas os scripts reais inseriram mais de 1 milhão de linhas.

### 5.1 Script de criação (`criacao_bd.sql`)

```sql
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
```

### 5.2 Script de população (`insercao_dados.sql`)

```sql
-- =============================================================================
-- Banco de Dados 1 - EACH-USP - Entrega final
-- Sistema de operações de uma companhia aérea
--
-- Script de inserção de dados (executar depois de criacao_bd.sql).
--
-- O banco completo tem 5.716 voos, 166.462 passageiros, 802.136 reservas
-- e 247.086 bagagens, de 01/01/2020 a 01/06/2027, gerados por setup/populate_history.py
-- (semente 2020, "agora" = 29/11/2026 13:30). Este script traz um recorte de no máximo
-- 50 linhas por tabela, escolhido para que todas as chaves estrangeiras resolvam:
--
--   * aeroportos, modelos e aeronaves: todos;
--   * status das aeronaves: o status atual de cada aeronave e os registros mais recentes;
--   * manutenções: as 50 mais recentes, incluindo as que estão em aberto;
--   * voos: os do dia 29/11/2026 em estados variados (concluído, em voo, atrasado,
--     cancelado e programado), com o histórico completo de status de cada um;
--   * passageiros, reservas e bagagens: passageiros desses voos, cobrindo todos os
--     status de reserva (nenhuma bagagem desses voos foi extraviada).
--
-- Os textos não têm acentos e os horários estão no fuso de Brasília.
-- =============================================================================

BEGIN;

-- aeroportos: 16 linhas
INSERT INTO aeroportos (cod_icao, nome, cidade, pais, latitude, longitude, altitude) VALUES
    ('SBGR', 'Aeroporto Internacional de Sao Paulo/Guarulhos', 'Sao Paulo', 'Brasil', -23.435556, -46.473056, 750),
    ('SBGL', 'Aeroporto Internacional do Rio de Janeiro/Galeao', 'Rio de Janeiro', 'Brasil', -22.809999, -43.250557, 9),
    ('SBBR', 'Aeroporto Internacional de Brasilia', 'Brasilia', 'Brasil', -15.8711, -47.918625, 1066),
    ('SBSV', 'Aeroporto Internacional de Salvador', 'Salvador', 'Brasil', -12.908611, -38.322498, 20),
    ('SBPA', 'Aeroporto Internacional Salgado Filho', 'Porto Alegre', 'Brasil', -29.994428, -51.171429, 3),
    ('SBCF', 'Aeroporto Internacional de Belo Horizonte', 'Belo Horizonte', 'Brasil', -19.624443, -43.971943, 828),
    ('SBRJ', 'Aeroporto Santos Dumont', 'Rio de Janeiro', 'Brasil', -22.910461, -43.163254, 3),
    ('SAEZ', 'Aeroporto Internacional Ministro Pistarini', 'Buenos Aires', 'Argentina', -34.822222, -58.535833, 20),
    ('KMIA', 'Miami International Airport', 'Miami', 'Estados Unidos', 25.795361, -80.290111, 3),
    ('SBRF', 'Aeroporto Internacional do Recife/Guararapes', 'Recife', 'Brasil', -8.126389, -34.923056, 10),
    ('SBFZ', 'Aeroporto Internacional de Fortaleza', 'Fortaleza', 'Brasil', -3.776283, -38.532556, 25),
    ('SBFL', 'Aeroporto Internacional de Florianopolis', 'Florianopolis', 'Brasil', -27.670278, -48.5475, 5),
    ('SBBE', 'Aeroporto Internacional de Belem/Val de Cans', 'Belem', 'Brasil', -1.379278, -48.47625, 16),
    ('SBCT', 'Aeroporto Internacional Afonso Pena', 'Curitiba', 'Brasil', -25.528475, -49.175775, 911),
    ('LPPT', 'Aeroporto Humberto Delgado', 'Lisboa', 'Portugal', 38.781311, -9.135919, 114),
    ('SCEL', 'Aeroporto Internacional Arturo Merino Benitez', 'Santiago', 'Chile', -33.392975, -70.785803, 474);

-- modelo_aeronave: 7 linhas
INSERT INTO modelo_aeronave (cod_modelo_aeronave, fabricante, modelo, qtd_assentos, capacidade_carga, autonomia_km) VALUES
    (1, 'Airbus', 'A320neo', 186, 18600.00, 6300),
    (2, 'Boeing', '737-800', 189, 20800.00, 5765),
    (3, 'Embraer', 'E195-E2', 146, 13200.00, 4800),
    (4, 'Airbus', 'A321neo', 220, 21500.00, 7400),
    (5, 'Boeing', '787-9', 296, 34000.00, 14140),
    (6, 'Embraer', 'E190-E2', 114, 11200.00, 5280),
    (7, 'ATR', '72-600', 70, 7500.00, 1528);

-- aeronaves: 18 linhas
INSERT INTO aeronaves (cod_aeronave, cod_modelo_aeronave, ano_fabricacao, observacoes) VALUES
    (1001, 1, 2021, 'Aeronave principal da rota domestica'),
    (1002, 2, 2019, 'Configuracao economica'),
    (1003, 3, 2022, 'Aeronave regional'),
    (1004, 4, 2023, 'Aeronave de alta capacidade'),
    (1005, 5, 2020, 'Aeronave para voos internacionais'),
    (1006, 6, 2024, 'Aeronave regional nova'),
    (1007, 1, 2018, 'Aeronave em reserva operacional'),
    (1008, 2, 2017, 'Aeronave aguardando revisao'),
    (1009, 2, 2011, 'Aeronave mais antiga da frota, devolvida ao arrendador em 2024'),
    (1010, 2, 2014, 'Configuracao economica'),
    (1011, 1, 2019, 'Assentos com espaco extra nas primeiras fileiras'),
    (1012, 3, 2020, 'Aeronave regional'),
    (1013, 5, 2018, 'Aeronave de longo curso'),
    (1014, 4, 2024, 'Aeronave de alta capacidade'),
    (1015, 7, 2016, 'Turboelice regional'),
    (1016, 7, 2021, 'Turboelice regional'),
    (1017, 6, 2025, 'Reforco da frota regional para a COP30'),
    (1018, 5, 2023, 'Aeronave de longo curso (rota de Lisboa)');

-- status_aeronave: 50 linhas
INSERT INTO status_aeronave (cod_status_aeronave, cod_aeronave, status, datahora) VALUES
    (770, 1009, 'fora_de_servico', TIMESTAMP '2024-01-31 10:00:00'),
    (1474, 1001, 'em_manutencao', TIMESTAMP '2026-09-18 22:30:37'),
    (1475, 1001, 'em_operacao', TIMESTAMP '2026-09-19 20:20:00'),
    (1476, 1001, 'em_manutencao', TIMESTAMP '2026-09-21 08:00:21'),
    (1477, 1005, 'em_manutencao', TIMESTAMP '2026-09-21 22:00:22'),
    (1478, 1005, 'em_operacao', TIMESTAMP '2026-09-22 20:10:00'),
    (1479, 1001, 'em_operacao', TIMESTAMP '2026-09-24 10:50:00'),
    (1480, 1014, 'em_manutencao', TIMESTAMP '2026-09-26 08:00:50'),
    (1481, 1014, 'em_operacao', TIMESTAMP '2026-09-30 05:50:00'),
    (1482, 1010, 'em_manutencao', TIMESTAMP '2026-10-01 08:00:18'),
    (1483, 1015, 'em_manutencao', TIMESTAMP '2026-10-02 22:00:20'),
    (1484, 1014, 'em_manutencao', TIMESTAMP '2026-10-02 22:00:32'),
    (1485, 1015, 'em_operacao', TIMESTAMP '2026-10-03 16:20:00'),
    (1486, 1014, 'em_operacao', TIMESTAMP '2026-10-04 01:00:00'),
    (1487, 1010, 'em_operacao', TIMESTAMP '2026-10-04 19:50:00'),
    (1488, 1003, 'em_manutencao', TIMESTAMP '2026-10-08 08:00:00'),
    (1489, 1012, 'em_operacao', TIMESTAMP '2026-10-09 19:00:00'),
    (1490, 1013, 'em_manutencao', TIMESTAMP '2026-10-09 22:30:19'),
    (1491, 1013, 'em_operacao', TIMESTAMP '2026-10-11 05:50:00'),
    (1492, 1011, 'em_manutencao', TIMESTAMP '2026-10-13 22:30:07'),
    (1493, 1004, 'em_manutencao', TIMESTAMP '2026-10-13 22:30:30'),
    (1494, 1011, 'em_operacao', TIMESTAMP '2026-10-14 20:30:00'),
    (1495, 1016, 'em_manutencao', TIMESTAMP '2026-10-14 22:00:22'),
    (1496, 1004, 'em_operacao', TIMESTAMP '2026-10-15 11:40:00'),
    (1497, 1016, 'em_operacao', TIMESTAMP '2026-10-15 22:20:00'),
    (1498, 1012, 'em_manutencao', TIMESTAMP '2026-10-17 22:30:42'),
    (1499, 1006, 'em_manutencao', TIMESTAMP '2026-10-19 08:00:24'),
    (1500, 1012, 'em_operacao', TIMESTAMP '2026-10-19 09:00:00'),
    (1501, 1002, 'em_manutencao', TIMESTAMP '2026-10-19 22:30:36'),
    (1502, 1002, 'em_operacao', TIMESTAMP '2026-10-20 22:40:00'),
    (1503, 1008, 'em_manutencao', TIMESTAMP '2026-10-22 08:00:00'),
    (1504, 1006, 'em_operacao', TIMESTAMP '2026-10-22 20:00:00'),
    (1505, 1011, 'em_manutencao', TIMESTAMP '2026-10-23 15:00:00'),
    (1506, 1011, 'em_operacao', TIMESTAMP '2026-10-28 04:50:00'),
    (1507, 1010, 'em_manutencao', TIMESTAMP '2026-11-02 22:00:01'),
    (1508, 1010, 'em_operacao', TIMESTAMP '2026-11-04 00:50:00'),
    (1509, 1016, 'em_manutencao', TIMESTAMP '2026-11-04 08:00:53'),
    (1510, 1007, 'em_manutencao', TIMESTAMP '2026-11-04 22:00:59'),
    (1511, 1007, 'em_operacao', TIMESTAMP '2026-11-05 15:20:00'),
    (1512, 1016, 'em_operacao', TIMESTAMP '2026-11-08 04:30:00'),
    (1513, 1013, 'em_manutencao', TIMESTAMP '2026-11-10 08:00:05'),
    (1514, 1017, 'em_manutencao', TIMESTAMP '2026-11-11 22:00:03'),
    (1515, 1017, 'em_operacao', TIMESTAMP '2026-11-13 00:30:00'),
    (1516, 1013, 'em_operacao', TIMESTAMP '2026-11-15 08:00:00'),
    (1517, 1006, 'em_manutencao', TIMESTAMP '2026-11-16 22:00:10'),
    (1518, 1006, 'em_operacao', TIMESTAMP '2026-11-18 02:20:00'),
    (1519, 1018, 'em_manutencao', TIMESTAMP '2026-11-26 22:00:14'),
    (1520, 1006, 'indisponivel', TIMESTAMP '2026-11-27 14:10:00'),
    (1521, 1018, 'em_operacao', TIMESTAMP '2026-11-28 01:40:00'),
    (1522, 1011, 'em_manutencao', TIMESTAMP '2026-11-28 18:20:00');

-- manutencao_aeronave: 50 linhas
INSERT INTO manutencao_aeronave (cod_manutencao, cod_aeronave, data_inicio, data_fim, tipo_manutencao, descricao, duracao_dias) VALUES
    (701, 1012, TIMESTAMP '2026-07-13 22:00:57', TIMESTAMP '2026-07-14 21:10:00', 'Manutencao de rotina', 'Troca de oleo dos motores', 2),
    (702, 1015, TIMESTAMP '2026-07-17 08:00:59', TIMESTAMP '2026-07-21 03:00:00', 'Inspecao preventiva', 'Inspecao dos sistemas hidraulicos', 5),
    (703, 1004, TIMESTAMP '2026-07-19 22:30:30', TIMESTAMP '2026-07-21 01:10:00', 'Manutencao de rotina', 'Verificacao dos sistemas de cabine e iluminacao', 3),
    (704, 1011, TIMESTAMP '2026-07-22 08:00:32', TIMESTAMP '2026-07-25 08:00:00', 'Inspecao preventiva', 'Check A completo', 4),
    (705, 1002, TIMESTAMP '2026-07-23 22:30:04', TIMESTAMP '2026-07-25 12:20:00', 'Manutencao de rotina', 'Troca de oleo dos motores', 3),
    (706, 1015, TIMESTAMP '2026-07-24 22:30:44', TIMESTAMP '2026-07-25 23:00:00', 'Manutencao de rotina', 'Inspecao diaria estendida e troca de filtros', 2),
    (707, 1012, TIMESTAMP '2026-07-26 08:00:17', TIMESTAMP '2026-07-30 05:00:00', 'Inspecao preventiva', 'Revisao dos sistemas de ar-condicionado e pressurizacao', 5),
    (708, 1010, TIMESTAMP '2026-07-29 22:30:41', TIMESTAMP '2026-07-31 04:30:00', 'Manutencao de rotina', 'Teste dos sistemas de navegacao', 3),
    (709, 1016, TIMESTAMP '2026-07-29 22:30:46', TIMESTAMP '2026-07-31 01:50:00', 'Manutencao de rotina', 'Inspecao diaria estendida e troca de filtros', 3),
    (710, 1003, TIMESTAMP '2026-07-30 22:00:48', TIMESTAMP '2026-08-01 08:20:00', 'Manutencao de rotina', 'Inspecao diaria estendida e troca de filtros', 3),
    (711, 1018, TIMESTAMP '2026-07-31 08:00:40', TIMESTAMP '2026-08-05 11:00:00', 'Inspecao preventiva', 'Inspecao boroscopica dos motores', 6),
    (712, 1008, TIMESTAMP '2026-08-03 08:00:59', TIMESTAMP '2026-08-06 16:10:00', 'Inspecao preventiva', 'Inspecao dos sistemas hidraulicos', 4),
    (713, 1017, TIMESTAMP '2026-08-05 22:00:44', TIMESTAMP '2026-08-06 20:00:00', 'Manutencao de rotina', 'Inspecao diaria estendida e troca de filtros', 2),
    (714, 1007, TIMESTAMP '2026-08-08 08:00:53', TIMESTAMP '2026-08-11 22:50:00', 'Inspecao preventiva', 'Inspecao estrutural de fuselagem', 4),
    (715, 1008, TIMESTAMP '2026-08-13 22:30:59', TIMESTAMP '2026-08-15 03:10:00', 'Manutencao de rotina', 'Troca de oleo dos motores', 3),
    (716, 1016, TIMESTAMP '2026-08-14 22:00:00', TIMESTAMP '2026-08-16 00:20:00', 'Corretiva', 'Falha no sensor de angulo de ataque', 3),
    (717, 1002, TIMESTAMP '2026-08-17 08:00:00', TIMESTAMP '2026-08-22 17:40:00', 'Inspecao preventiva', 'Revisao dos sistemas de combustivel', 6),
    (718, 1007, TIMESTAMP '2026-08-18 22:30:15', TIMESTAMP '2026-08-19 19:10:00', 'Manutencao de rotina', 'Verificacao dos sistemas de cabine e iluminacao', 2),
    (719, 1017, TIMESTAMP '2026-08-21 08:00:18', TIMESTAMP '2026-08-25 00:20:00', 'Inspecao preventiva', 'Inspecao boroscopica dos motores', 5),
    (720, 1001, TIMESTAMP '2026-08-23 07:30:44', TIMESTAMP '2026-09-17 17:20:00', 'Grande revisao', 'Revisao estrutural com pintura e reconfiguracao de cabine', 26),
    (721, 1012, TIMESTAMP '2026-08-26 07:00:00', TIMESTAMP '2026-08-27 04:50:00', 'Corretiva', 'Falha no reversor do motor', 2),
    (722, 1013, TIMESTAMP '2026-09-02 21:00:00', TIMESTAMP '2026-09-03 17:20:00', 'Corretiva', 'Vazamento de combustivel na asa', 2),
    (723, 1006, TIMESTAMP '2026-09-09 22:30:30', TIMESTAMP '2026-09-10 15:20:00', 'Manutencao de rotina', 'Teste dos sistemas de navegacao', 2),
    (724, 1018, TIMESTAMP '2026-09-11 22:30:48', TIMESTAMP '2026-09-13 06:20:00', 'Manutencao de rotina', 'Troca de oleo dos motores', 3),
    (725, 1012, TIMESTAMP '2026-09-15 07:30:44', TIMESTAMP '2026-10-09 19:00:00', 'Grande revisao', 'Check D - revisao estrutural completa', 25),
    (726, 1001, TIMESTAMP '2026-09-18 22:30:37', TIMESTAMP '2026-09-19 20:20:00', 'Manutencao de rotina', 'Inspecao de pneus e freios', 2),
    (727, 1001, TIMESTAMP '2026-09-21 08:00:21', TIMESTAMP '2026-09-24 10:50:00', 'Inspecao preventiva', 'Check A completo', 4),
    (728, 1005, TIMESTAMP '2026-09-21 22:00:22', TIMESTAMP '2026-09-22 20:10:00', 'Manutencao de rotina', 'Verificacao dos sistemas de cabine e iluminacao', 2),
    (729, 1014, TIMESTAMP '2026-09-26 08:00:50', TIMESTAMP '2026-09-30 05:50:00', 'Inspecao preventiva', 'Inspecao estrutural de fuselagem', 5),
    (730, 1010, TIMESTAMP '2026-10-01 08:00:18', TIMESTAMP '2026-10-04 19:50:00', 'Inspecao preventiva', 'Revisao dos sistemas de combustivel', 4),
    (731, 1015, TIMESTAMP '2026-10-02 22:00:20', TIMESTAMP '2026-10-03 16:20:00', 'Manutencao de rotina', 'Teste dos sistemas de navegacao', 2),
    (732, 1014, TIMESTAMP '2026-10-02 22:00:32', TIMESTAMP '2026-10-04 01:00:00', 'Manutencao de rotina', 'Lubrificacao do trem de pouso e verificacao de freios', 3),
    (733, 1003, TIMESTAMP '2026-10-08 08:00:00', NULL, 'Inspecao de motor', 'Inspecao boroscopica dos discos de turbina do motor PW1900G (boletim de servico Pratt & Whitney)', NULL),
    (734, 1013, TIMESTAMP '2026-10-09 22:30:19', TIMESTAMP '2026-10-11 05:50:00', 'Manutencao de rotina', 'Inspecao de pneus e freios', 3),
    (735, 1011, TIMESTAMP '2026-10-13 22:30:07', TIMESTAMP '2026-10-14 20:30:00', 'Manutencao de rotina', 'Inspecao diaria estendida e troca de filtros', 2),
    (736, 1004, TIMESTAMP '2026-10-13 22:30:30', TIMESTAMP '2026-10-15 11:40:00', 'Manutencao de rotina', 'Lubrificacao do trem de pouso e verificacao de freios', 3),
    (737, 1016, TIMESTAMP '2026-10-14 22:00:22', TIMESTAMP '2026-10-15 22:20:00', 'Manutencao de rotina', 'Teste dos sistemas de navegacao', 2),
    (738, 1012, TIMESTAMP '2026-10-17 22:30:42', TIMESTAMP '2026-10-19 09:00:00', 'Manutencao de rotina', 'Inspecao diaria estendida e troca de filtros', 3),
    (739, 1006, TIMESTAMP '2026-10-19 08:00:24', TIMESTAMP '2026-10-22 20:00:00', 'Inspecao preventiva', 'Inspecao boroscopica dos motores', 4),
    (740, 1002, TIMESTAMP '2026-10-19 22:30:36', TIMESTAMP '2026-10-20 22:40:00', 'Manutencao de rotina', 'Inspecao diaria estendida e troca de filtros', 2),
    (741, 1008, TIMESTAMP '2026-10-22 08:00:00', NULL, 'Grande revisao', 'Check C - revisao estrutural programada', NULL),
    (742, 1011, TIMESTAMP '2026-10-23 15:00:00', TIMESTAMP '2026-10-28 04:50:00', 'Corretiva', 'Pane no APU', 6),
    (743, 1010, TIMESTAMP '2026-11-02 22:00:01', TIMESTAMP '2026-11-04 00:50:00', 'Manutencao de rotina', 'Inspecao de pneus e freios', 3),
    (744, 1016, TIMESTAMP '2026-11-04 08:00:53', TIMESTAMP '2026-11-08 04:30:00', 'Inspecao preventiva', 'Revisao dos sistemas de ar-condicionado e pressurizacao', 5),
    (745, 1007, TIMESTAMP '2026-11-04 22:00:59', TIMESTAMP '2026-11-05 15:20:00', 'Manutencao de rotina', 'Troca de oleo dos motores', 2),
    (746, 1013, TIMESTAMP '2026-11-10 08:00:05', TIMESTAMP '2026-11-15 08:00:00', 'Inspecao preventiva', 'Inspecao estrutural de fuselagem', 6),
    (747, 1017, TIMESTAMP '2026-11-11 22:00:03', TIMESTAMP '2026-11-13 00:30:00', 'Manutencao de rotina', 'Inspecao de pneus e freios', 3),
    (748, 1006, TIMESTAMP '2026-11-16 22:00:10', TIMESTAMP '2026-11-18 02:20:00', 'Manutencao de rotina', 'Inspecao de pneus e freios', 3),
    (749, 1018, TIMESTAMP '2026-11-26 22:00:14', TIMESTAMP '2026-11-28 01:40:00', 'Manutencao de rotina', 'Inspecao de pneus e freios', 3),
    (750, 1011, TIMESTAMP '2026-11-28 18:20:00', NULL, 'Corretiva', 'Colisao com ave (bird strike) no pouso em Guarulhos: inspecao do motor 2', NULL);

-- voo: 23 linhas
INSERT INTO voo (cod_voo, datahora_estimado_partida, cod_aeronave, cod_aeroporto_origem, cod_aeroporto_destino, datahora_estimado_chegada, datahora_embarque, datahora_partida, datahora_chegada, observacoes) VALUES
    (3100, TIMESTAMP '2026-11-29 06:50:00', 1007, 'SBGR', 'SBGL', TIMESTAMP '2026-11-29 07:50:00', TIMESTAMP '2026-11-29 08:30:00', TIMESTAMP '2026-11-29 09:04:00', TIMESTAMP '2026-11-29 10:06:00', NULL),
    (2100, TIMESTAMP '2026-11-29 07:15:00', 1015, 'SBRJ', 'SBCF', TIMESTAMP '2026-11-29 08:30:00', TIMESTAMP '2026-11-29 07:04:00', TIMESTAMP '2026-11-29 07:21:00', TIMESTAMP '2026-11-29 08:33:00', NULL),
    (4100, TIMESTAMP '2026-11-29 07:30:00', 1002, 'SBGL', 'SBBR', TIMESTAMP '2026-11-29 09:10:00', TIMESTAMP '2026-11-29 07:09:00', TIMESTAMP '2026-11-29 07:42:00', TIMESTAMP '2026-11-29 09:22:00', NULL),
    (3500, TIMESTAMP '2026-11-29 07:40:00', 1001, 'SBGR', 'SBPA', TIMESTAMP '2026-11-29 09:20:00', TIMESTAMP '2026-11-29 07:17:00', TIMESTAMP '2026-11-29 07:50:00', TIMESTAMP '2026-11-29 09:28:00', NULL),
    (3101, TIMESTAMP '2026-11-29 08:35:00', 1007, 'SBGL', 'SBGR', TIMESTAMP '2026-11-29 09:35:00', TIMESTAMP '2026-11-29 10:01:00', TIMESTAMP '2026-11-29 10:41:00', TIMESTAMP '2026-11-29 11:33:00', NULL),
    (2101, TIMESTAMP '2026-11-29 09:00:00', 1015, 'SBCF', 'SBRJ', TIMESTAMP '2026-11-29 10:15:00', TIMESTAMP '2026-11-29 08:44:00', TIMESTAMP '2026-11-29 09:07:00', TIMESTAMP '2026-11-29 10:13:00', NULL),
    (3201, TIMESTAMP '2026-11-29 09:35:00', 1010, 'SBBR', 'SBGR', TIMESTAMP '2026-11-29 11:15:00', TIMESTAMP '2026-11-29 09:14:00', TIMESTAMP '2026-11-29 09:47:00', TIMESTAMP '2026-11-29 11:27:00', NULL),
    (4101, TIMESTAMP '2026-11-29 09:55:00', 1002, 'SBBR', 'SBGL', TIMESTAMP '2026-11-29 11:35:00', TIMESTAMP '2026-11-29 09:29:00', TIMESTAMP '2026-11-29 10:01:00', TIMESTAMP '2026-11-29 11:44:00', NULL),
    (3501, TIMESTAMP '2026-11-29 10:05:00', 1001, 'SBPA', 'SBGR', TIMESTAMP '2026-11-29 11:45:00', TIMESTAMP '2026-11-29 09:37:00', TIMESTAMP '2026-11-29 10:13:00', TIMESTAMP '2026-11-29 11:55:00', NULL),
    (3102, TIMESTAMP '2026-11-29 12:40:00', 1012, 'SBGR', 'SBGL', TIMESTAMP '2026-11-29 13:40:00', TIMESTAMP '2026-11-29 12:24:00', TIMESTAMP '2026-11-29 12:56:00', NULL, NULL),
    (3103, TIMESTAMP '2026-11-29 14:25:00', 1012, 'SBGL', 'SBGR', TIMESTAMP '2026-11-29 15:25:00', NULL, NULL, NULL, NULL),
    (3302, TIMESTAMP '2026-11-29 15:30:00', 1004, 'SBGR', 'SBSV', TIMESTAMP '2026-11-29 17:50:00', NULL, NULL, NULL, NULL),
    (8102, TIMESTAMP '2026-11-29 16:30:00', 1001, 'SBGR', 'SAEZ', TIMESTAMP '2026-11-29 19:10:00', NULL, NULL, NULL, NULL),
    (2102, TIMESTAMP '2026-11-29 17:05:00', 1017, 'SBRJ', 'SBCF', TIMESTAMP '2026-11-29 18:20:00', NULL, NULL, NULL, NULL),
    (3202, TIMESTAMP '2026-11-29 17:50:00', 1014, 'SBGR', 'SBBR', TIMESTAMP '2026-11-29 19:30:00', NULL, NULL, NULL, NULL),
    (3104, TIMESTAMP '2026-11-29 18:20:00', 1007, 'SBGR', 'SBGL', TIMESTAMP '2026-11-29 19:20:00', NULL, NULL, NULL, NULL),
    (3303, TIMESTAMP '2026-11-29 18:35:00', 1004, 'SBSV', 'SBGR', TIMESTAMP '2026-11-29 20:55:00', NULL, NULL, NULL, NULL),
    (2103, TIMESTAMP '2026-11-29 18:50:00', 1017, 'SBCF', 'SBRJ', TIMESTAMP '2026-11-29 20:05:00', NULL, NULL, NULL, NULL),
    (3105, TIMESTAMP '2026-11-29 20:05:00', 1007, 'SBGL', 'SBGR', TIMESTAMP '2026-11-29 21:05:00', NULL, NULL, NULL, NULL),
    (3203, TIMESTAMP '2026-11-29 20:15:00', 1014, 'SBBR', 'SBGR', TIMESTAMP '2026-11-29 21:55:00', NULL, NULL, NULL, NULL),
    (8103, TIMESTAMP '2026-11-29 20:20:00', 1001, 'SAEZ', 'SBGR', TIMESTAMP '2026-11-29 23:00:00', NULL, NULL, NULL, NULL),
    (8500, TIMESTAMP '2026-11-29 23:05:00', 1018, 'SBGR', 'KMIA', TIMESTAMP '2026-11-30 07:40:00', NULL, NULL, NULL, NULL),
    (8501, TIMESTAMP '2026-11-30 19:40:00', 1018, 'KMIA', 'SBGR', TIMESTAMP '2026-12-01 04:15:00', NULL, NULL, NULL, NULL);

-- status_voo: 50 linhas
INSERT INTO status_voo (cod_status_voo, cod_voo, datahora_estimado_partida, status, datahora, descricao) VALUES
    (15389, 3201, TIMESTAMP '2026-11-29 09:35:00', 'programado', TIMESTAMP '2026-08-01 08:40:00', 'Voo criado'),
    (15514, 3100, TIMESTAMP '2026-11-29 06:50:00', 'programado', TIMESTAMP '2026-08-17 10:10:00', 'Voo criado'),
    (15515, 3101, TIMESTAMP '2026-11-29 08:35:00', 'programado', TIMESTAMP '2026-08-17 10:10:00', 'Voo criado'),
    (15518, 3202, TIMESTAMP '2026-11-29 17:50:00', 'programado', TIMESTAMP '2026-08-18 18:10:00', 'Voo criado'),
    (15519, 3203, TIMESTAMP '2026-11-29 20:15:00', 'programado', TIMESTAMP '2026-08-18 18:10:00', 'Voo criado'),
    (15522, 3500, TIMESTAMP '2026-11-29 07:40:00', 'programado', TIMESTAMP '2026-08-19 13:30:00', 'Voo criado'),
    (15523, 3501, TIMESTAMP '2026-11-29 10:05:00', 'programado', TIMESTAMP '2026-08-19 13:30:00', 'Voo criado'),
    (15534, 3104, TIMESTAMP '2026-11-29 18:20:00', 'programado', TIMESTAMP '2026-08-20 14:35:00', 'Voo criado'),
    (15535, 3105, TIMESTAMP '2026-11-29 20:05:00', 'programado', TIMESTAMP '2026-08-20 14:35:00', 'Voo criado'),
    (15580, 2100, TIMESTAMP '2026-11-29 07:15:00', 'programado', TIMESTAMP '2026-08-25 17:40:00', 'Voo criado'),
    (15581, 2101, TIMESTAMP '2026-11-29 09:00:00', 'programado', TIMESTAMP '2026-08-25 17:40:00', 'Voo criado'),
    (15637, 3102, TIMESTAMP '2026-11-29 12:40:00', 'programado', TIMESTAMP '2026-08-31 11:40:00', 'Voo criado'),
    (15638, 3103, TIMESTAMP '2026-11-29 14:25:00', 'programado', TIMESTAMP '2026-08-31 11:40:00', 'Voo criado'),
    (15699, 8102, TIMESTAMP '2026-11-29 16:30:00', 'programado', TIMESTAMP '2026-09-07 14:30:00', 'Voo criado'),
    (15700, 8103, TIMESTAMP '2026-11-29 20:20:00', 'programado', TIMESTAMP '2026-09-07 14:30:00', 'Voo criado'),
    (15822, 3302, TIMESTAMP '2026-11-29 15:30:00', 'programado', TIMESTAMP '2026-09-21 10:15:00', 'Voo criado'),
    (15823, 3303, TIMESTAMP '2026-11-29 18:35:00', 'programado', TIMESTAMP '2026-09-21 10:15:00', 'Voo criado'),
    (15837, 4100, TIMESTAMP '2026-11-29 07:30:00', 'programado', TIMESTAMP '2026-09-24 17:45:00', 'Voo criado'),
    (15838, 4101, TIMESTAMP '2026-11-29 09:55:00', 'programado', TIMESTAMP '2026-09-24 17:45:00', 'Voo criado'),
    (15938, 8500, TIMESTAMP '2026-11-29 23:05:00', 'programado', TIMESTAMP '2026-10-04 15:50:00', 'Voo criado'),
    (15939, 8501, TIMESTAMP '2026-11-30 19:40:00', 'programado', TIMESTAMP '2026-10-04 15:50:00', 'Voo criado'),
    (15950, 2102, TIMESTAMP '2026-11-29 17:05:00', 'programado', TIMESTAMP '2026-10-05 16:45:00', 'Voo criado'),
    (15951, 2103, TIMESTAMP '2026-11-29 18:50:00', 'programado', TIMESTAMP '2026-10-05 16:45:00', 'Voo criado'),
    (16605, 3100, TIMESTAMP '2026-11-29 06:50:00', 'atrasado', TIMESTAMP '2026-11-29 05:55:00', 'Nova previsao de partida: 29/11 08:10 (Procedimentos de embarque)'),
    (16607, 3100, TIMESTAMP '2026-11-29 06:50:00', 'atrasado', TIMESTAMP '2026-11-29 07:12:00', 'Nova previsao de partida: 29/11 09:05 (Procedimentos de embarque)'),
    (16608, 2100, TIMESTAMP '2026-11-29 07:15:00', 'em_voo', TIMESTAMP '2026-11-29 07:21:00', 'Decolagem registrada'),
    (16609, 3101, TIMESTAMP '2026-11-29 08:35:00', 'atrasado', TIMESTAMP '2026-11-29 07:42:00', 'Nova previsao de partida: 29/11 09:40 (Chegada tardia da aeronave)'),
    (16610, 4100, TIMESTAMP '2026-11-29 07:30:00', 'em_voo', TIMESTAMP '2026-11-29 07:42:00', 'Decolagem registrada'),
    (16611, 3500, TIMESTAMP '2026-11-29 07:40:00', 'em_voo', TIMESTAMP '2026-11-29 07:50:00', 'Decolagem registrada'),
    (16612, 2100, TIMESTAMP '2026-11-29 07:15:00', 'concluido', TIMESTAMP '2026-11-29 08:33:00', 'Pouso registrado'),
    (16614, 3100, TIMESTAMP '2026-11-29 06:50:00', 'em_voo', TIMESTAMP '2026-11-29 09:04:00', 'Decolagem registrada'),
    (16615, 2101, TIMESTAMP '2026-11-29 09:00:00', 'em_voo', TIMESTAMP '2026-11-29 09:07:00', 'Decolagem registrada'),
    (16616, 3101, TIMESTAMP '2026-11-29 08:35:00', 'atrasado', TIMESTAMP '2026-11-29 09:11:00', 'Nova previsao de partida: 29/11 10:40 (Chegada tardia da aeronave)'),
    (16617, 4100, TIMESTAMP '2026-11-29 07:30:00', 'concluido', TIMESTAMP '2026-11-29 09:22:00', 'Pouso registrado'),
    (16618, 3500, TIMESTAMP '2026-11-29 07:40:00', 'concluido', TIMESTAMP '2026-11-29 09:28:00', 'Pouso registrado'),
    (16621, 3201, TIMESTAMP '2026-11-29 09:35:00', 'em_voo', TIMESTAMP '2026-11-29 09:47:00', 'Decolagem registrada'),
    (16622, 4101, TIMESTAMP '2026-11-29 09:55:00', 'em_voo', TIMESTAMP '2026-11-29 10:01:00', 'Decolagem registrada'),
    (16623, 3100, TIMESTAMP '2026-11-29 06:50:00', 'concluido', TIMESTAMP '2026-11-29 10:06:00', 'Pouso registrado'),
    (16624, 2101, TIMESTAMP '2026-11-29 09:00:00', 'concluido', TIMESTAMP '2026-11-29 10:13:00', 'Pouso registrado'),
    (16625, 3501, TIMESTAMP '2026-11-29 10:05:00', 'em_voo', TIMESTAMP '2026-11-29 10:13:00', 'Decolagem registrada'),
    (16626, 3101, TIMESTAMP '2026-11-29 08:35:00', 'em_voo', TIMESTAMP '2026-11-29 10:41:00', 'Decolagem registrada'),
    (16629, 3201, TIMESTAMP '2026-11-29 09:35:00', 'concluido', TIMESTAMP '2026-11-29 11:27:00', 'Pouso registrado'),
    (16630, 3101, TIMESTAMP '2026-11-29 08:35:00', 'concluido', TIMESTAMP '2026-11-29 11:33:00', 'Pouso registrado'),
    (16631, 4101, TIMESTAMP '2026-11-29 09:55:00', 'concluido', TIMESTAMP '2026-11-29 11:44:00', 'Pouso registrado'),
    (16632, 3501, TIMESTAMP '2026-11-29 10:05:00', 'concluido', TIMESTAMP '2026-11-29 11:55:00', 'Pouso registrado'),
    (16633, 3102, TIMESTAMP '2026-11-29 12:40:00', 'atrasado', TIMESTAMP '2026-11-29 12:24:00', 'Nova previsao de partida: 29/11 12:55 (Trafego aereo intenso)'),
    (16634, 3202, TIMESTAMP '2026-11-29 17:50:00', 'cancelado', TIMESTAMP '2026-11-29 12:36:00', 'Readequacao da malha aerea'),
    (16635, 3203, TIMESTAMP '2026-11-29 20:15:00', 'cancelado', TIMESTAMP '2026-11-29 12:38:00', 'Readequacao da malha aerea'),
    (16636, 3102, TIMESTAMP '2026-11-29 12:40:00', 'em_voo', TIMESTAMP '2026-11-29 12:56:00', 'Decolagem registrada'),
    (16637, 3103, TIMESTAMP '2026-11-29 14:25:00', 'atrasado', TIMESTAMP '2026-11-29 13:00:00', 'Nova previsao de partida: 29/11 15:40 (Condicoes meteorologicas)');

-- passageiros: 50 linhas
INSERT INTO passageiros (cod_passageiro, nome, cpf, data_nascimento, nacionalidade) VALUES
    (19036, 'Anthony Harris', '66206072177', DATE '1987-06-28', 'Estadunidense'),
    (31919, 'Thiago Pires', '45688471760', DATE '1993-04-06', 'Brasileiro'),
    (32651, 'Juliana Marchetti Nunes', '55540860470', DATE '1969-09-16', 'Brasileira'),
    (34988, 'Caio Figueiredo Xavier', '85383106740', DATE '1989-08-13', 'Brasileiro'),
    (36155, 'Silvia Sales', '47193540092', DATE '1976-03-31', 'Brasileira'),
    (46717, 'Joao Miguel Sanches', '06373214990', DATE '1996-01-25', 'Brasileiro'),
    (60208, 'Aline Batista Lima', '60974590681', DATE '1990-07-18', 'Brasileira'),
    (63946, 'Everton Ribeiro', '14375704454', DATE '1972-09-19', 'Brasileiro'),
    (77771, 'Marcelo Lacerda Nunes', '74811888588', DATE '1989-11-13', 'Brasileiro'),
    (79506, 'Maria Clara Nakamura Pacheco', '35786119300', DATE '1987-12-24', 'Brasileira'),
    (90894, 'Leonardo Reis Miranda', '21228784523', DATE '1990-09-05', 'Brasileiro'),
    (91403, 'Maria Julia Oliveira Peixoto', '10574576398', DATE '2000-10-09', 'Brasileira'),
    (91591, 'Danilo Cabral Galvao', '65877367854', DATE '1988-09-28', 'Brasileiro'),
    (101898, 'Pedro Henrique Torres', '89131377122', DATE '2012-06-24', 'Brasileiro'),
    (102548, 'Poliana Borges Carvalho', '34938075385', DATE '2006-11-02', 'Brasileira'),
    (106091, 'Paulo Mota Bueno', '58943965141', DATE '1989-09-05', 'Brasileiro'),
    (113298, 'Poliana Cabral Khoury', '09112741701', DATE '1968-10-11', 'Brasileira'),
    (113627, 'Laura Farias Alves', '19646699014', DATE '1983-04-27', 'Brasileira'),
    (116095, 'Juliano Couto Amaral', '47295315667', DATE '1987-06-23', 'Brasileiro'),
    (117195, 'Barbara Camargo Malta', '35619481700', DATE '1989-02-22', 'Brasileira'),
    (123261, 'Carlos Eduardo Costa Lima', '29893275172', DATE '1960-06-17', 'Brasileiro'),
    (126691, 'Maria Helena Marinho Guedes', '09439531622', DATE '1982-12-03', 'Brasileira'),
    (129448, 'Pedro Lucas Abdala Miranda', '87224059765', DATE '1999-06-11', 'Brasileiro'),
    (129868, 'Celia Azevedo Camargo', '80442244240', DATE '1970-03-29', 'Brasileira'),
    (132598, 'Lorena Dominguez Espinoza', '04464058256', DATE '1976-03-30', 'Colombiana'),
    (132893, 'Priscila Galvao', '04586489308', DATE '1974-10-08', 'Brasileira'),
    (136385, 'Mirela Simoes Ribeiro', '13978677601', DATE '1999-10-01', 'Brasileira'),
    (139507, 'Patrick Loureiro Paiva', '30660900432', DATE '1971-12-06', 'Brasileiro'),
    (142076, 'Marcos Pimentel Zanella', '87027084775', DATE '1979-01-13', 'Brasileiro'),
    (142131, 'Rafael Sampaio Teixeira', '23600940171', DATE '1976-03-09', 'Brasileiro'),
    (142358, 'Joaquim Franco Ramos', '66598883490', DATE '1988-03-24', 'Brasileiro'),
    (142841, 'Flavia Nakamura Rabelo', '03918980863', DATE '1988-01-12', 'Brasileira'),
    (146735, 'Isadora Muniz Seixas', '99022074480', DATE '1959-01-22', 'Brasileira'),
    (151937, 'Benedito Quintela Campos', '52665211122', DATE '1964-07-29', 'Brasileiro'),
    (155876, 'Kaique Esteves Mendes', '17182173581', DATE '2019-05-20', 'Brasileiro'),
    (156534, 'Maria Pacheco Campos', '36123573284', DATE '2001-10-01', 'Brasileira'),
    (159074, 'Iara Sales Amaral', '19329960014', DATE '1980-10-17', 'Brasileira'),
    (161801, 'Giovanna Holanda Franco', '53904425200', DATE '1983-06-22', 'Brasileira'),
    (165278, 'Reinaldo Haddad Bezerra', '76871773983', DATE '1973-03-27', 'Brasileiro'),
    (168369, 'Valter Gusmao Duarte', '56648464020', DATE '1949-10-28', 'Brasileiro'),
    (170001, 'Mercedes Gimenez Suarez', '74603183453', DATE '1996-05-24', 'Argentina'),
    (170494, 'Igor Godoy Caldeira', '45594419284', DATE '1990-11-18', 'Brasileiro'),
    (170563, 'Keiko Sakamoto', '90621395234', DATE '1998-04-27', 'Japonesa'),
    (170594, 'Jefferson Magalhaes Luz', '85068171450', DATE '1995-12-17', 'Brasileiro'),
    (170708, 'Laura Luz Salgado', '20351624910', DATE '1951-05-16', 'Brasileira'),
    (170778, 'Denise Furtado Andrade', '83024463003', DATE '1975-12-27', 'Brasileira'),
    (170810, 'Celia Malta Estrela', '30843612312', DATE '1983-01-09', 'Brasileira'),
    (170817, 'Patricia Campos Marinho', '33851304500', DATE '1988-05-12', 'Brasileira'),
    (171046, 'Sabrina Loureiro Prates', '36819168888', DATE '1985-11-23', 'Brasileira'),
    (171129, 'Maria Cardozo Ferreyra', '64834734196', DATE '1971-09-19', 'Argentina');

-- passageiro_voo: 50 linhas
INSERT INTO passageiro_voo (cod_passageiro, cod_voo, datahora_estimado_partida, assento, datahora_checkin, status) VALUES
    (46717, 3100, TIMESTAMP '2026-11-29 06:50:00', NULL, NULL, 'cancelado'),
    (63946, 3100, TIMESTAMP '2026-11-29 06:50:00', NULL, NULL, 'no_show'),
    (79506, 3100, TIMESTAMP '2026-11-29 06:50:00', NULL, NULL, 'cancelado'),
    (102548, 3100, TIMESTAMP '2026-11-29 06:50:00', '25F', TIMESTAMP '2026-11-27 20:27:51', 'no_show'),
    (126691, 3100, TIMESTAMP '2026-11-29 06:50:00', '31F', TIMESTAMP '2026-11-28 09:56:17', 'embarcou'),
    (129448, 3100, TIMESTAMP '2026-11-29 06:50:00', '28F', TIMESTAMP '2026-11-29 05:10:10', 'embarcou'),
    (132893, 3100, TIMESTAMP '2026-11-29 06:50:00', '04B', TIMESTAMP '2026-11-28 11:33:49', 'embarcou'),
    (142076, 3100, TIMESTAMP '2026-11-29 06:50:00', '26A', NULL, 'no_show'),
    (142358, 3100, TIMESTAMP '2026-11-29 06:50:00', '01D', TIMESTAMP '2026-11-27 14:59:01', 'no_show'),
    (151937, 3100, TIMESTAMP '2026-11-29 06:50:00', '14E', TIMESTAMP '2026-11-29 05:06:15', 'embarcou'),
    (170494, 3100, TIMESTAMP '2026-11-29 06:50:00', NULL, NULL, 'cancelado'),
    (34988, 2100, TIMESTAMP '2026-11-29 07:15:00', '11D', TIMESTAMP '2026-11-28 12:38:15', 'embarcou'),
    (156534, 2100, TIMESTAMP '2026-11-29 07:15:00', NULL, NULL, 'cancelado'),
    (159074, 2100, TIMESTAMP '2026-11-29 07:15:00', '03C', TIMESTAMP '2026-11-28 07:52:22', 'embarcou'),
    (91403, 4100, TIMESTAMP '2026-11-29 07:30:00', '20D', TIMESTAMP '2026-11-27 18:29:46', 'embarcou'),
    (170563, 4100, TIMESTAMP '2026-11-29 07:30:00', '13E', TIMESTAMP '2026-11-29 05:52:49', 'embarcou'),
    (77771, 3500, TIMESTAMP '2026-11-29 07:40:00', '25A', TIMESTAMP '2026-11-28 04:04:18', 'embarcou'),
    (170594, 3500, TIMESTAMP '2026-11-29 07:40:00', '06E', TIMESTAMP '2026-11-29 05:58:42', 'embarcou'),
    (129868, 3101, TIMESTAMP '2026-11-29 08:35:00', '10D', TIMESTAMP '2026-11-29 06:09:02', 'embarcou'),
    (168369, 3101, TIMESTAMP '2026-11-29 08:35:00', '23F', TIMESTAMP '2026-11-27 20:04:03', 'embarcou'),
    (101898, 2101, TIMESTAMP '2026-11-29 09:00:00', '03F', TIMESTAMP '2026-11-27 23:47:41', 'embarcou'),
    (117195, 2101, TIMESTAMP '2026-11-29 09:00:00', '02C', TIMESTAMP '2026-11-28 01:21:26', 'embarcou'),
    (113627, 3201, TIMESTAMP '2026-11-29 09:35:00', '14E', TIMESTAMP '2026-11-28 10:00:13', 'embarcou'),
    (116095, 3201, TIMESTAMP '2026-11-29 09:35:00', '27B', TIMESTAMP '2026-11-29 08:42:43', 'embarcou'),
    (123261, 4101, TIMESTAMP '2026-11-29 09:55:00', '08F', TIMESTAMP '2026-11-28 13:24:34', 'embarcou'),
    (170708, 4101, TIMESTAMP '2026-11-29 09:55:00', '01B', TIMESTAMP '2026-11-29 09:02:45', 'embarcou'),
    (32651, 3501, TIMESTAMP '2026-11-29 10:05:00', '01B', TIMESTAMP '2026-11-29 08:20:14', 'embarcou'),
    (139507, 3501, TIMESTAMP '2026-11-29 10:05:00', '15D', TIMESTAMP '2026-11-27 12:55:05', 'embarcou'),
    (170778, 3102, TIMESTAMP '2026-11-29 12:40:00', '06C', TIMESTAMP '2026-11-29 11:20:27', 'embarcou'),
    (31919, 3103, TIMESTAMP '2026-11-29 14:25:00', '09A', TIMESTAMP '2026-11-28 02:13:07', 'realizou_checkin'),
    (146735, 3103, TIMESTAMP '2026-11-29 14:25:00', '10D', TIMESTAMP '2026-11-29 12:49:23', 'realizou_checkin'),
    (165278, 3103, TIMESTAMP '2026-11-29 14:25:00', '20C', TIMESTAMP '2026-11-29 12:25:37', 'realizou_checkin'),
    (170810, 3103, TIMESTAMP '2026-11-29 14:25:00', '12D', TIMESTAMP '2026-11-29 13:01:07', 'realizou_checkin'),
    (170817, 3103, TIMESTAMP '2026-11-29 14:25:00', '01C', TIMESTAMP '2026-11-29 13:19:58', 'realizou_checkin'),
    (90894, 3302, TIMESTAMP '2026-11-29 15:30:00', '35E', NULL, 'comprado'),
    (91591, 3302, TIMESTAMP '2026-11-29 15:30:00', '02F', NULL, 'comprado'),
    (106091, 3302, TIMESTAMP '2026-11-29 15:30:00', NULL, NULL, 'comprado'),
    (113298, 3302, TIMESTAMP '2026-11-29 15:30:00', '06C', TIMESTAMP '2026-11-28 17:47:11', 'realizou_checkin'),
    (142841, 3302, TIMESTAMP '2026-11-29 15:30:00', NULL, NULL, 'comprado'),
    (170001, 8102, TIMESTAMP '2026-11-29 16:30:00', '08A', TIMESTAMP '2026-11-29 02:42:13', 'realizou_checkin'),
    (136385, 2102, TIMESTAMP '2026-11-29 17:05:00', '03E', TIMESTAMP '2026-11-29 03:00:35', 'realizou_checkin'),
    (60208, 3202, TIMESTAMP '2026-11-29 17:50:00', NULL, NULL, 'cancelado'),
    (36155, 3104, TIMESTAMP '2026-11-29 18:20:00', '05D', TIMESTAMP '2026-11-29 03:23:54', 'realizou_checkin'),
    (142131, 3303, TIMESTAMP '2026-11-29 18:35:00', NULL, NULL, 'cancelado'),
    (171046, 2103, TIMESTAMP '2026-11-29 18:50:00', '09C', TIMESTAMP '2026-11-28 19:51:48', 'realizou_checkin'),
    (161801, 3105, TIMESTAMP '2026-11-29 20:05:00', '03D', TIMESTAMP '2026-11-29 10:54:04', 'realizou_checkin'),
    (155876, 3203, TIMESTAMP '2026-11-29 20:15:00', NULL, NULL, 'cancelado'),
    (171129, 8103, TIMESTAMP '2026-11-29 20:20:00', '06A', TIMESTAMP '2026-11-28 16:58:34', 'realizou_checkin'),
    (19036, 8500, TIMESTAMP '2026-11-29 23:05:00', '03C', NULL, 'comprado'),
    (132598, 8501, TIMESTAMP '2026-11-30 19:40:00', NULL, NULL, 'comprado');

-- bagagem: 39 linhas
INSERT INTO bagagem (etiqueta, cod_passageiro, cod_voo, datahora_estimado_partida, peso, status, datahora_registro) VALUES
    ('BAG-126691-01', 126691, 3100, TIMESTAMP '2026-11-29 06:50:00', 15.5, 'entregue', TIMESTAMP '2026-11-29 05:01:12'),
    ('BAG-126691-02', 126691, 3100, TIMESTAMP '2026-11-29 06:50:00', 15.2, 'entregue', TIMESTAMP '2026-11-29 04:52:04'),
    ('BAG-129448-01', 129448, 3100, TIMESTAMP '2026-11-29 06:50:00', 23, 'entregue', TIMESTAMP '2026-11-29 05:11:57'),
    ('BAG-132893-01', 132893, 3100, TIMESTAMP '2026-11-29 06:50:00', 10.2, 'entregue', TIMESTAMP '2026-11-29 05:42:55'),
    ('BAG-132893-02', 132893, 3100, TIMESTAMP '2026-11-29 06:50:00', 18.4, 'entregue', TIMESTAMP '2026-11-29 04:33:11'),
    ('BAG-151937-01', 151937, 3100, TIMESTAMP '2026-11-29 06:50:00', 8.3, 'entregue', TIMESTAMP '2026-11-29 05:07:32'),
    ('BAG-159074-02', 159074, 2100, TIMESTAMP '2026-11-29 07:15:00', 14.6, 'entregue', TIMESTAMP '2026-11-29 06:24:52'),
    ('BAG-159074-03', 159074, 2100, TIMESTAMP '2026-11-29 07:15:00', 18.5, 'entregue', TIMESTAMP '2026-11-29 05:06:36'),
    ('BAG-34988-02', 34988, 2100, TIMESTAMP '2026-11-29 07:15:00', 19.7, 'entregue', TIMESTAMP '2026-11-29 06:21:39'),
    ('BAG-34988-03', 34988, 2100, TIMESTAMP '2026-11-29 07:15:00', 19.4, 'entregue', TIMESTAMP '2026-11-29 05:44:36'),
    ('BAG-170563-01', 170563, 4100, TIMESTAMP '2026-11-29 07:30:00', 15.7, 'entregue', TIMESTAMP '2026-11-29 05:54:31'),
    ('BAG-91403-03', 91403, 4100, TIMESTAMP '2026-11-29 07:30:00', 14.6, 'entregue', TIMESTAMP '2026-11-29 05:12:16'),
    ('BAG-170594-01', 170594, 3500, TIMESTAMP '2026-11-29 07:40:00', 10.8, 'entregue', TIMESTAMP '2026-11-29 06:00:47'),
    ('BAG-77771-01', 77771, 3500, TIMESTAMP '2026-11-29 07:40:00', 8.9, 'entregue', TIMESTAMP '2026-11-29 05:52:14'),
    ('BAG-129868-01', 129868, 3101, TIMESTAMP '2026-11-29 08:35:00', 17.8, 'entregue', TIMESTAMP '2026-11-29 06:11:17'),
    ('BAG-129868-02', 129868, 3101, TIMESTAMP '2026-11-29 08:35:00', 18.1, 'entregue', TIMESTAMP '2026-11-29 06:12:54'),
    ('BAG-168369-01', 168369, 3101, TIMESTAMP '2026-11-29 08:35:00', 15.9, 'entregue', TIMESTAMP '2026-11-29 07:28:34'),
    ('BAG-168369-02', 168369, 3101, TIMESTAMP '2026-11-29 08:35:00', 12.00, 'entregue', TIMESTAMP '2026-11-29 07:22:57'),
    ('BAG-101898-02', 101898, 2101, TIMESTAMP '2026-11-29 09:00:00', 8.00, 'entregue', TIMESTAMP '2026-11-29 07:41:44'),
    ('BAG-117195-02', 117195, 2101, TIMESTAMP '2026-11-29 09:00:00', 12.8, 'entregue', TIMESTAMP '2026-11-29 08:04:39'),
    ('BAG-113627-02', 113627, 3201, TIMESTAMP '2026-11-29 09:35:00', 9.5, 'entregue', TIMESTAMP '2026-11-29 07:27:13'),
    ('BAG-113627-03', 113627, 3201, TIMESTAMP '2026-11-29 09:35:00', 9.1, 'entregue', TIMESTAMP '2026-11-29 07:01:39'),
    ('BAG-116095-01', 116095, 3201, TIMESTAMP '2026-11-29 09:35:00', 18.8, 'entregue', TIMESTAMP '2026-11-29 08:44:02'),
    ('BAG-116095-02', 116095, 3201, TIMESTAMP '2026-11-29 09:35:00', 16.9, 'entregue', TIMESTAMP '2026-11-29 08:44:23'),
    ('BAG-123261-01', 123261, 4101, TIMESTAMP '2026-11-29 09:55:00', 13.7, 'entregue', TIMESTAMP '2026-11-29 08:12:51'),
    ('BAG-123261-02', 123261, 4101, TIMESTAMP '2026-11-29 09:55:00', 18.3, 'entregue', TIMESTAMP '2026-11-29 07:54:40'),
    ('BAG-170708-01', 170708, 4101, TIMESTAMP '2026-11-29 09:55:00', 16.00, 'entregue', TIMESTAMP '2026-11-29 09:06:29'),
    ('BAG-170708-02', 170708, 4101, TIMESTAMP '2026-11-29 09:55:00', 23, 'entregue', TIMESTAMP '2026-11-29 09:04:51'),
    ('BAG-139507-02', 139507, 3501, TIMESTAMP '2026-11-29 10:05:00', 17.1, 'entregue', TIMESTAMP '2026-11-29 09:00:51'),
    ('BAG-139507-03', 139507, 3501, TIMESTAMP '2026-11-29 10:05:00', 12.5, 'entregue', TIMESTAMP '2026-11-29 08:40:15'),
    ('BAG-32651-02', 32651, 3501, TIMESTAMP '2026-11-29 10:05:00', 23, 'entregue', TIMESTAMP '2026-11-29 08:23:16'),
    ('BAG-32651-03', 32651, 3501, TIMESTAMP '2026-11-29 10:05:00', 15.5, 'entregue', TIMESTAMP '2026-11-29 08:23:53'),
    ('BAG-170778-01', 170778, 3102, TIMESTAMP '2026-11-29 12:40:00', 23, 'despachada', TIMESTAMP '2026-11-29 11:24:11'),
    ('BAG-146735-04', 146735, 3103, TIMESTAMP '2026-11-29 14:25:00', 16.8, 'registrada', TIMESTAMP '2026-11-29 12:51:29'),
    ('BAG-165278-03', 165278, 3103, TIMESTAMP '2026-11-29 14:25:00', 22.4, 'despachada', TIMESTAMP '2026-11-29 12:29:29'),
    ('BAG-170810-01', 170810, 3103, TIMESTAMP '2026-11-29 14:25:00', 20.8, 'despachada', TIMESTAMP '2026-11-29 13:04:56'),
    ('BAG-170817-01', 170817, 3103, TIMESTAMP '2026-11-29 14:25:00', 15.6, 'despachada', TIMESTAMP '2026-11-29 13:21:15'),
    ('BAG-31919-03', 31919, 3103, TIMESTAMP '2026-11-29 14:25:00', 22.8, 'despachada', TIMESTAMP '2026-11-29 12:30:26'),
    ('BAG-113298-03', 113298, 3302, TIMESTAMP '2026-11-29 15:30:00', 11.2, 'despachada', TIMESTAMP '2026-11-29 12:56:13');

-- As sequências continuam depois dos códigos inseridos.
SELECT setval('seq_status_aeronave', (SELECT MAX(cod_status_aeronave) FROM status_aeronave));
SELECT setval('seq_manutencao_aeronave', (SELECT MAX(cod_manutencao) FROM manutencao_aeronave));
SELECT setval('seq_status_voo', (SELECT MAX(cod_status_voo) FROM status_voo));

COMMIT;
```

<div style="page-break-after: always;"></div>

## 6. Consultas embutidas na aplicação

Todas as consultas ficam em arquivos `.sql` em `backend/src/main/resources/queries/` e são executadas pelo backend como *prepared statements*: os `?` são substituídos pelos parâmetros informados na interface. Assim, o frontend nunca envia SQL, apenas escolhe uma consulta pré-armazenada e informa seus parâmetros, o que evita injeção de SQL.

A seção 6.1 traz as consultas de leitura.

### 6.1 Consultas de leitura

#### Sumário

**Voos**
1. [searchFlights: busca de voos (RF01)](#1-searchflights-busca-de-voos-rf01)
2. [getFlight: dados de um voo](#2-getflight-dados-de-um-voo)
3. [getFlightStatusHistory: histórico de status do voo](#3-getflightstatushistory-histórico-de-status-do-voo)
4. [getFlightOccupancy: ocupação de um voo (RF07)](#4-getflightoccupancy-ocupação-de-um-voo-rf07)
5. [getFlightPassengers: passageiros de um voo (RF07/RF11)](#5-getflightpassengers-passageiros-de-um-voo-rf07rf11)
6. [getFlightSeatMap: mapa de assentos (RF07)](#6-getflightseatmap-mapa-de-assentos-rf07)
7. [findAvailableAircraft: aeronaves aptas para um voo (RF04)](#7-findavailableaircraft-aeronaves-aptas-para-um-voo-rf04)

**Aeroportos**

8. [listAirports: lista de aeroportos](#8-listairports-lista-de-aeroportos)
9. [getAirportMovements: partidas e chegadas de um aeroporto (RF02)](#9-getairportmovements-partidas-e-chegadas-de-um-aeroporto-rf02)

**Aeronaves e manutenção**

10. [listAircraft: lista da frota](#10-listaircraft-lista-da-frota)
11. [listAircraftModels: modelos de aeronave](#11-listaircraftmodels-modelos-de-aeronave)
12. [getAircraft: dados de uma aeronave](#12-getaircraft-dados-de-uma-aeronave)
13. [getAircraftAvailability: disponibilidade de aeronaves (RF03)](#13-getaircraftavailability-disponibilidade-de-aeronaves-rf03)
14. [getAircraftHistory: linha do tempo da aeronave (RF10)](#14-getaircrafthistory-linha-do-tempo-da-aeronave-rf10)
15. [listMaintenanceTypes: tipos de manutenção](#15-listmaintenancetypes-tipos-de-manutenção)

**Passageiros e bagagens**

16. [findPassenger: busca de passageiros (RF12)](#16-findpassenger-busca-de-passageiros-rf12)
17. [getPassengerInfo: perfil e histórico do passageiro (RF12)](#17-getpassengerinfo-perfil-e-histórico-do-passageiro-rf12)
18. [getBaggageReceipt: comprovante de bagagem (RF14)](#18-getbaggagereceipt-comprovante-de-bagagem-rf14)

**Painel (visão geral)**

19. [getDashboardSummary: indicadores do dia](#19-getdashboardsummary-indicadores-do-dia)
20. [getHourlyMovements: movimentos por hora](#20-gethourlymovements-movimentos-por-hora)
21. [getRecentActivity: atividade recente](#21-getrecentactivity-atividade-recente)

**Relatórios**

22. [getOccupancyReport: ocupação por rota e/ou modelo (RF15)](#22-getoccupancyreport-ocupação-por-rota-eou-modelo-rf15)
23. [getDelayRanking: ranking de aeroportos por atrasos e cancelamentos (RF16)](#23-getdelayranking-ranking-de-aeroportos-por-atrasos-e-cancelamentos-rf16)
24. [getMaintenanceAverageByModel: média de dias de manutenção por modelo (RF17)](#24-getmaintenanceaveragebymodel-média-de-dias-de-manutenção-por-modelo-rf17)
25. [getAircraftAboveMaintenanceAverage: aeronaves acima da média de manutenção (RF18)](#25-getaircraftabovemaintenanceaverage-aeronaves-acima-da-média-de-manutenção-rf18)

---

#### Voos

##### 1. searchFlights: busca de voos (RF01)

**Arquivo:** `searchFlights.sql`

**Enunciado:** busca voos por data, rota (origem e destino), aeroporto (origem ou destino) e/ou
status atual. Os filtros vazios são ignorados. Para cada voo, mostra horários previstos e reais,
cidades, aeronave, status atual e o atraso na partida em minutos.

**Parâmetros:** data, origem (ICAO), destino (ICAO), aeroporto (ICAO), status.

```sql
WITH p AS (
    SELECT CAST(NULLIF(CAST(? AS VARCHAR), '') AS DATE) AS data,
           UPPER(NULLIF(CAST(? AS VARCHAR), ''))        AS origem,
           UPPER(NULLIF(CAST(? AS VARCHAR), ''))        AS destino,
           UPPER(NULLIF(CAST(? AS VARCHAR), ''))        AS aeroporto,
           NULLIF(CAST(? AS VARCHAR), '')               AS status
)
SELECT v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_chegada,
       v.datahora_partida,
       v.datahora_chegada,
       v.cod_aeroporto_origem,  o.cidade AS cidade_origem,
       v.cod_aeroporto_destino, d.cidade AS cidade_destino,
       v.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo_aeronave,
       s.status AS status_atual,
       ROUND(EXTRACT(EPOCH FROM (v.datahora_partida - v.datahora_estimado_partida)) / 60)
           AS atraso_partida_min,
       v.observacoes
FROM voo v
CROSS JOIN p
JOIN aeroportos o ON o.cod_icao = v.cod_aeroporto_origem
JOIN aeroportos d ON d.cod_icao = v.cod_aeroporto_destino
JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida
WHERE (p.data IS NULL OR v.datahora_estimado_partida::date = p.data)
  AND (p.origem IS NULL OR v.cod_aeroporto_origem = p.origem)
  AND (p.destino IS NULL OR v.cod_aeroporto_destino = p.destino)
  AND (p.aeroporto IS NULL OR p.aeroporto IN (v.cod_aeroporto_origem, v.cod_aeroporto_destino))
  AND (p.status IS NULL OR s.status = p.status)
ORDER BY v.datahora_estimado_partida, v.cod_voo;
```

##### 2. getFlight: dados de um voo

**Arquivo:** `getFlight.sql`

**Enunciado:** traz todos os dados de um voo, identificado pela chave `(cod_voo,
datahora_estimado_partida)`: horários previstos e reais (embarque, partida, chegada), aeroportos de
origem e destino com nome e cidade, aeronave e modelo, status atual, atraso na partida em minutos e
distância da rota em km.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_chegada,
       v.datahora_embarque,
       v.datahora_partida,
       v.datahora_chegada,
       v.cod_aeroporto_origem,  o.nome AS nome_origem,  o.cidade AS cidade_origem,
       v.cod_aeroporto_destino, d.nome AS nome_destino, d.cidade AS cidade_destino,
       v.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo_aeronave,
       m.qtd_assentos,
       s.status    AS status_atual,
       s.datahora  AS datahora_status,
       s.descricao AS descricao_status,
       ROUND(EXTRACT(EPOCH FROM (v.datahora_partida - v.datahora_estimado_partida)) / 60)
           AS atraso_partida_min,
       fn_distancia_km(v.cod_aeroporto_origem, v.cod_aeroporto_destino) AS distancia_km,
       v.observacoes
FROM voo v
JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
JOIN aeroportos o ON o.cod_icao = v.cod_aeroporto_origem
JOIN aeroportos d ON d.cod_icao = v.cod_aeroporto_destino
JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida;
```

##### 3. getFlightStatusHistory: histórico de status do voo

**Arquivo:** `getFlightStatusHistory.sql`

**Enunciado:** lista todos os registros de status de um voo em ordem cronológica.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT sv.cod_status_voo, sv.status, sv.datahora, sv.descricao
FROM status_voo sv
JOIN p ON sv.cod_voo = p.cod_voo AND sv.datahora_estimado_partida = p.partida
ORDER BY sv.datahora, sv.cod_status_voo;
```

##### 4. getFlightOccupancy: ocupação de um voo (RF07)

**Arquivo:** `getFlightOccupancy.sql`

**Enunciado:** mede a ocupação de um voo: assentos ocupados, quantos fizeram check-in, quantos
embarcaram, quantos foram *no-show*, assentos livres e taxa de ocupação (%). Passageiros *no-show*
contam como ocupados, porque o assento foi vendido. Reservas canceladas não contam.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT v.cod_voo, v.datahora_estimado_partida,
       m.fabricante || ' ' || m.modelo AS modelo_aeronave,
       m.qtd_assentos,
       COUNT(*) FILTER (WHERE pv.status <> 'cancelado')                      AS assentos_ocupados,
       COUNT(*) FILTER (WHERE pv.status IN ('realizou_checkin', 'embarcou')) AS com_checkin,
       COUNT(*) FILTER (WHERE pv.status = 'embarcou')                        AS embarcados,
       COUNT(*) FILTER (WHERE pv.status = 'no_show')                         AS no_show,
       m.qtd_assentos - COUNT(*) FILTER (WHERE pv.status <> 'cancelado')     AS assentos_livres,
       ROUND(100.0 * COUNT(*) FILTER (WHERE pv.status <> 'cancelado') / m.qtd_assentos, 1)
           AS taxa_ocupacao_pct
FROM voo v
JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN passageiro_voo pv
       ON pv.cod_voo = v.cod_voo
      AND pv.datahora_estimado_partida = v.datahora_estimado_partida
GROUP BY v.cod_voo, v.datahora_estimado_partida, m.fabricante, m.modelo, m.qtd_assentos;
```

##### 5. getFlightPassengers: passageiros de um voo (RF07/RF11)

**Arquivo:** `getFlightPassengers.sql`

**Enunciado:** lista os passageiros de um voo com assento, status da reserva, horário do check-in,
quantidade de bagagens e peso total despachado.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade,
       pv.assento, pv.status, pv.datahora_checkin,
       COUNT(b.etiqueta)        AS qtd_bagagens,
       COALESCE(SUM(b.peso), 0) AS peso_bagagens
FROM passageiro_voo pv
JOIN p ON pv.cod_voo = p.cod_voo AND pv.datahora_estimado_partida = p.partida
JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
LEFT JOIN bagagem b
       ON b.cod_passageiro = pv.cod_passageiro
      AND b.cod_voo = pv.cod_voo
      AND b.datahora_estimado_partida = pv.datahora_estimado_partida
GROUP BY ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade,
         pv.assento, pv.status, pv.datahora_checkin
ORDER BY pv.assento NULLS LAST, ps.nome;
```

##### 6. getFlightSeatMap: mapa de assentos (RF07)

**Arquivo:** `getFlightSeatMap.sql`

**Enunciado:** monta o mapa de assentos do voo. Gera todos os assentos do modelo da aeronave com
`fn_layout_assentos` e indica, para cada um, se está ocupado e por qual passageiro (reservas
canceladas não ocupam assento).

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
),
alvo AS (
    SELECT v.cod_voo, v.datahora_estimado_partida, m.qtd_assentos
    FROM voo v
    JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
    JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
)
SELECT l.assento, l.fileira, l.letra,
       pv.cod_passageiro, ps.nome, pv.status,
       pv.cod_passageiro IS NOT NULL AS ocupado
FROM alvo
CROSS JOIN LATERAL fn_layout_assentos(alvo.qtd_assentos) l
LEFT JOIN passageiro_voo pv
       ON pv.cod_voo = alvo.cod_voo
      AND pv.datahora_estimado_partida = alvo.datahora_estimado_partida
      AND pv.assento = l.assento
      AND pv.status <> 'cancelado'
LEFT JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
ORDER BY l.fileira, l.letra;
```

##### 7. findAvailableAircraft: aeronaves aptas para um voo (RF04)

**Arquivo:** `findAvailableAircraft.sql`

**Enunciado:** lista todas as aeronaves da frota como candidatas a assumir um voo e diz se cada uma
está apta. Quando não está, informa o motivo. Usa as mesmas regras da troca de aeronave:

- o voo precisa estar programado ou atrasado;
- a aeronave precisa estar em operação;
- não pode ter outro voo (não cancelado) com horário sobreposto;
- precisa ter assentos para todos os passageiros ativos;
- precisa ter autonomia para a distância da rota.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
),
alvo AS (
    SELECT v.cod_voo,
           v.datahora_estimado_partida,
           v.datahora_estimado_chegada,
           v.cod_aeronave,
           COALESCE(s.status, 'programado') AS status_voo,
           fn_distancia_km(v.cod_aeroporto_origem, v.cod_aeroporto_destino) AS distancia_km,
           (SELECT COUNT(*)
              FROM passageiro_voo pv
             WHERE pv.cod_voo = v.cod_voo
               AND pv.datahora_estimado_partida = v.datahora_estimado_partida
               AND pv.status <> 'cancelado') AS passageiros_ativos
    FROM voo v
    JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
),
candidatas AS (
    SELECT a.cod_aeronave,
           m.fabricante || ' ' || m.modelo AS modelo,
           m.qtd_assentos,
           m.autonomia_km,
           sa.status AS status_atual,
           alvo.status_voo,
           alvo.distancia_km,
           alvo.passageiros_ativos,
           a.cod_aeronave = alvo.cod_aeronave AS atual,
           conflito.cod_voo                   AS voo_conflitante,
           conflito.datahora_estimado_partida AS partida_conflitante,
           conflito.datahora_estimado_chegada AS chegada_conflitante
    FROM aeronaves a
    CROSS JOIN alvo
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    LEFT JOIN vw_status_atual_aeronave sa ON sa.cod_aeronave = a.cod_aeronave
    LEFT JOIN LATERAL (
        SELECT o.cod_voo, o.datahora_estimado_partida, o.datahora_estimado_chegada
        FROM voo o
        LEFT JOIN vw_status_atual_voo os
               ON os.cod_voo = o.cod_voo
              AND os.datahora_estimado_partida = o.datahora_estimado_partida
        WHERE o.cod_aeronave = a.cod_aeronave
          AND NOT (o.cod_voo = alvo.cod_voo AND o.datahora_estimado_partida = alvo.datahora_estimado_partida)
          AND COALESCE(os.status, '') <> 'cancelado'
          AND o.datahora_estimado_partida < alvo.datahora_estimado_chegada
          AND o.datahora_estimado_chegada > alvo.datahora_estimado_partida
        ORDER BY o.datahora_estimado_partida
        LIMIT 1
    ) conflito ON true
),
avaliadas AS (
    SELECT c.*,
           CASE
               WHEN c.status_voo NOT IN ('programado', 'atrasado')
                   THEN 'Voo ' || fn_rotulo_status(c.status_voo) || ': troca não permitida'
               WHEN c.atual
                   THEN 'Aeronave atual do voo'
               WHEN COALESCE(c.status_atual, '') <> 'em_operacao'
                   THEN 'Aeronave ' || fn_rotulo_status(c.status_atual)
               WHEN c.voo_conflitante IS NOT NULL
                   THEN 'Conflito com o voo ' || c.voo_conflitante || ' ('
                        || to_char(c.partida_conflitante, 'DD/MM HH24:MI') || ' a '
                        || to_char(c.chegada_conflitante, 'DD/MM HH24:MI') || ')'
               WHEN c.passageiros_ativos > c.qtd_assentos
                   THEN 'Capacidade insuficiente (' || c.qtd_assentos || ' assentos para '
                        || c.passageiros_ativos || ' passageiros)'
               WHEN c.distancia_km > c.autonomia_km
                   THEN 'Autonomia insuficiente (' || c.autonomia_km || ' km para uma rota de '
                        || c.distancia_km || ' km)'
           END AS motivo
    FROM candidatas c
)
SELECT av.cod_aeronave,
       av.modelo,
       av.qtd_assentos,
       av.autonomia_km,
       av.status_atual,
       av.distancia_km,
       av.passageiros_ativos,
       av.atual,
       av.voo_conflitante,
       av.motivo IS NULL AS apta,
       av.motivo
FROM avaliadas av
ORDER BY apta DESC, av.atual, av.cod_aeronave;
```

---

#### Aeroportos

##### 8. listAirports: lista de aeroportos

**Arquivo:** `listAirports.sql`

**Enunciado:** lista todos os aeroportos cadastrados (código ICAO, nome, cidade e país). É usada
nos seletores de aeroporto da interface.

**Parâmetros:** nenhum.

```sql
SELECT cod_icao, nome, cidade, pais
FROM aeroportos
ORDER BY cod_icao;
```

##### 9. getAirportMovements: partidas e chegadas de um aeroporto (RF02)

**Arquivo:** `getAirportMovements.sql`

**Enunciado:** lista as partidas e chegadas de um aeroporto em uma data, com horário previsto,
horário real, o outro aeroporto da rota (e sua cidade), a aeronave e o status atual. A partida conta
pela data prevista de partida e a chegada pela data prevista de chegada, porque um voo noturno pode
partir num dia e chegar no outro.

**Parâmetros:** código ICAO do aeroporto, data.

```sql
WITH p AS (
    SELECT UPPER(CAST(? AS VARCHAR)) AS icao,
           CAST(? AS DATE)           AS data
)
SELECT 'partida' AS tipo,
       v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_partida AS horario_previsto,
       v.datahora_partida          AS horario_real,
       v.cod_aeroporto_destino     AS outro_aeroporto,
       outro.cidade                AS cidade_outro_aeroporto,
       v.cod_aeronave,
       s.status                    AS status_atual
FROM voo v
JOIN p ON v.cod_aeroporto_origem = p.icao
      AND v.datahora_estimado_partida::date = p.data
JOIN aeroportos outro ON outro.cod_icao = v.cod_aeroporto_destino
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida
UNION ALL
SELECT 'chegada',
       v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_chegada,
       v.datahora_chegada,
       v.cod_aeroporto_origem,
       outro.cidade,
       v.cod_aeronave,
       s.status
FROM voo v
JOIN p ON v.cod_aeroporto_destino = p.icao
      AND v.datahora_estimado_chegada::date = p.data
JOIN aeroportos outro ON outro.cod_icao = v.cod_aeroporto_origem
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida
ORDER BY horario_previsto, tipo;
```

---

#### Aeronaves e manutenção

##### 10. listAircraft: lista da frota

**Arquivo:** `listAircraft.sql`

**Enunciado:** lista todas as aeronaves da frota com modelo, fabricante, quantidade de assentos,
ano de fabricação e status atual.

**Parâmetros:** nenhum.

```sql
SELECT a.cod_aeronave,
       m.modelo,
       m.fabricante,
       m.qtd_assentos,
       s.status AS status_atual,
       a.cod_modelo_aeronave,
       a.ano_fabricacao
FROM aeronaves a
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave s ON s.cod_aeronave = a.cod_aeronave
ORDER BY a.cod_aeronave;
```

##### 11. listAircraftModels: modelos de aeronave

**Arquivo:** `listAircraftModels.sql`

**Enunciado:** lista os modelos de aeronave com fabricante, assentos, capacidade de carga e
autonomia.

**Parâmetros:** nenhum.

```sql
SELECT cod_modelo_aeronave, fabricante, modelo, qtd_assentos, capacidade_carga, autonomia_km
FROM modelo_aeronave
ORDER BY cod_modelo_aeronave;
```

##### 12. getAircraft: dados de uma aeronave

**Arquivo:** `getAircraft.sql`

**Enunciado:** traz os dados de uma aeronave: dados do modelo, status atual (com o horário em que
começou) e a manutenção em aberto, se houver.

**Parâmetros:** código da aeronave.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_aeronave
)
SELECT a.cod_aeronave,
       a.ano_fabricacao,
       a.observacoes,
       m.cod_modelo_aeronave,
       m.fabricante,
       m.modelo,
       m.qtd_assentos,
       m.capacidade_carga,
       m.autonomia_km,
       s.status   AS status_atual,
       s.datahora AS datahora_status,
       ma.cod_manutencao  AS cod_manutencao_aberta,
       ma.tipo_manutencao AS tipo_manutencao_aberta,
       ma.descricao       AS descricao_manutencao_aberta,
       ma.data_inicio     AS inicio_manutencao_aberta
FROM aeronaves a
JOIN p ON a.cod_aeronave = p.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave s ON s.cod_aeronave = a.cod_aeronave
LEFT JOIN manutencao_aeronave ma
       ON ma.cod_aeronave = a.cod_aeronave
      AND ma.data_fim IS NULL;
```

##### 13. getAircraftAvailability: disponibilidade de aeronaves (RF03)

**Arquivo:** `getAircraftAvailability.sql`

**Enunciado:** verifica se uma aeronave (ou toda a frota, quando o código vem vazio) está
disponível em um período. Uma aeronave está disponível quando:

- seu status atual é "em operação";
- não tem manutenção sobreposta ao período;
- não tem voo não cancelado sobreposto ao período.

Para cada aeronave, também devolve a quantidade de voos no período e a lista desses voos em JSON.
A consulta não considera a posição geográfica da aeronave nem o tempo mínimo em solo entre voos.

**Parâmetros:** código da aeronave (opcional), início do período, fim do período.

```sql
WITH p AS (
    SELECT CAST(NULLIF(CAST(? AS VARCHAR), '') AS INTEGER) AS cod_aeronave,
           CAST(? AS TIMESTAMP) AS inicio,
           CAST(? AS TIMESTAMP) AS fim
),
voos_periodo AS (
    SELECT v.cod_voo, v.cod_aeronave,
           v.datahora_estimado_partida, v.datahora_estimado_chegada,
           v.cod_aeroporto_origem, v.cod_aeroporto_destino,
           s.status AS status_voo
    FROM voo v
    CROSS JOIN p
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE v.datahora_estimado_partida < p.fim
      AND v.datahora_estimado_chegada > p.inicio
      AND COALESCE(s.status, '') <> 'cancelado'
),
manut_periodo AS (
    SELECT ma.cod_aeronave
    FROM manutencao_aeronave ma
    CROSS JOIN p
    WHERE ma.data_inicio < p.fim
      AND COALESCE(ma.data_fim, 'infinity'::timestamp) > p.inicio
)
SELECT a.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo,
       m.qtd_assentos,
       sa.status AS status_atual,
       (SELECT COUNT(*) FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave) AS voos_no_periodo,
       EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave) AS manutencao_no_periodo,
       COALESCE(sa.status = 'em_operacao', false)
       AND NOT EXISTS (SELECT 1 FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave)
       AND NOT EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave)
           AS disponivel,
       COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'cod_voo', vp.cod_voo,
                      'datahora_estimado_partida', vp.datahora_estimado_partida,
                      'datahora_estimado_chegada', vp.datahora_estimado_chegada,
                      'origem', vp.cod_aeroporto_origem,
                      'destino', vp.cod_aeroporto_destino,
                      'status', vp.status_voo)
                  ORDER BY vp.datahora_estimado_partida)
           FROM voos_periodo vp
           WHERE vp.cod_aeronave = a.cod_aeronave
       ), '[]'::jsonb) AS voos
FROM aeronaves a
CROSS JOIN p
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave sa ON sa.cod_aeronave = a.cod_aeronave
WHERE p.cod_aeronave IS NULL OR a.cod_aeronave = p.cod_aeronave
ORDER BY disponivel DESC, a.cod_aeronave;
```

##### 14. getAircraftHistory: linha do tempo da aeronave (RF10)

**Arquivo:** `getAircraftHistory.sql`

**Enunciado:** monta a linha do tempo de uma aeronave juntando, com `UNION ALL`, três tipos de
evento: voos, manutenções e mudanças de status. O período é opcional. A coluna `planejado` marca os
eventos que ainda vão acontecer.

**Parâmetros:** código da aeronave, início do período (opcional), fim do período (opcional).

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_aeronave,
           COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP), '-infinity'::timestamp) AS inicio,
           COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP), 'infinity'::timestamp)  AS fim
),
eventos AS (
    SELECT 'voo' AS tipo,
           COALESCE(v.datahora_partida, v.datahora_estimado_partida) AS inicio,
           COALESCE(v.datahora_chegada, v.datahora_estimado_chegada) AS fim,
           v.cod_voo || ' ' || v.cod_aeroporto_origem || ' → ' || v.cod_aeroporto_destino AS descricao,
           s.status AS situacao,
           v.cod_voo,
           v.datahora_estimado_partida
    FROM voo v
    JOIN p ON v.cod_aeronave = p.cod_aeronave
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    UNION ALL
    SELECT 'manutencao',
           ma.data_inicio,
           ma.data_fim,
           ma.tipo_manutencao || COALESCE(': ' || ma.descricao, ''),
           CASE WHEN ma.data_fim IS NULL THEN 'aberta' ELSE 'encerrada' END,
           NULL,
           NULL
    FROM manutencao_aeronave ma
    JOIN p ON ma.cod_aeronave = p.cod_aeronave
    UNION ALL
    SELECT 'status', sa.datahora, NULL, sa.status, sa.status, NULL, NULL
    FROM status_aeronave sa
    JOIN p ON sa.cod_aeronave = p.cod_aeronave
)
SELECT e.*, e.inicio > LOCALTIMESTAMP AS planejado
FROM eventos e
CROSS JOIN p
WHERE e.inicio BETWEEN p.inicio AND p.fim
ORDER BY e.inicio, e.tipo;
```

##### 15. listMaintenanceTypes: tipos de manutenção

**Arquivo:** `listMaintenanceTypes.sql`

**Enunciado:** lista os tipos de manutenção já registrados, sem repetição. A interface usa a lista
como sugestão nos filtros e formulários.

**Parâmetros:** nenhum.

```sql
SELECT DISTINCT tipo_manutencao
FROM manutencao_aeronave
ORDER BY tipo_manutencao;
```

---

#### Passageiros e bagagens

##### 16. findPassenger: busca de passageiros (RF12)

**Arquivo:** `findPassenger.sql`

**Enunciado:** busca passageiros por código, parte do nome (sem diferenciar maiúsculas) ou CPF (com
ou sem máscara: só os dígitos são comparados). Campos vazios são ignorados e basta um dos campos
casar. Devolve no máximo 50 resultados.

**Parâmetros:** código, nome, CPF.

```sql
WITH p AS (
    SELECT NULLIF(TRIM(CAST(? AS VARCHAR)), '')                       AS codigo,
           NULLIF(TRIM(CAST(? AS VARCHAR)), '')                       AS nome,
           NULLIF(regexp_replace(CAST(? AS VARCHAR), '\D', '', 'g'), '') AS cpf
)
SELECT ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade, ps.data_nascimento
FROM passageiros ps
CROSS JOIN p
WHERE CAST(ps.cod_passageiro AS TEXT) = p.codigo
   OR ps.nome ILIKE '%' || p.nome || '%'
   OR ps.cpf = p.cpf
ORDER BY ps.nome
LIMIT 50;
```

##### 17. getPassengerInfo: perfil e histórico do passageiro (RF12)

**Arquivo:** `getPassengerInfo.sql`

**Enunciado:** traz o perfil de um passageiro e o histórico de voos dele em JSON. Para cada voo,
mostra rota, horários, assento, status da reserva, horário do check-in, status atual do voo e as
bagagens do passageiro naquele voo.

**Parâmetros:** código do passageiro.

```sql
SELECT ps.cod_passageiro,
       ps.nome,
       ps.cpf,
       ps.data_nascimento,
       ps.nacionalidade,
       COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'cod_voo', pv.cod_voo,
                      'datahora_estimado_partida', v.datahora_estimado_partida,
                      'datahora_estimado_chegada', v.datahora_estimado_chegada,
                      'origem', v.cod_aeroporto_origem,
                      'destino', v.cod_aeroporto_destino,
                      'assento', pv.assento,
                      'status', pv.status,
                      'datahora_checkin', pv.datahora_checkin,
                      'status_voo', s.status,
                      'bagagens', COALESCE((
                          SELECT jsonb_agg(jsonb_build_object(
                                     'etiqueta', b.etiqueta,
                                     'peso', b.peso,
                                     'status', b.status)
                                 ORDER BY b.etiqueta)
                          FROM bagagem b
                          WHERE b.cod_passageiro = pv.cod_passageiro
                            AND b.cod_voo = pv.cod_voo
                            AND b.datahora_estimado_partida = pv.datahora_estimado_partida
                      ), '[]'::jsonb))
                  ORDER BY v.datahora_estimado_partida, pv.cod_voo)
           FROM passageiro_voo pv
           JOIN voo v
             ON v.cod_voo = pv.cod_voo
            AND v.datahora_estimado_partida = pv.datahora_estimado_partida
           LEFT JOIN vw_status_atual_voo s
                  ON s.cod_voo = pv.cod_voo
                 AND s.datahora_estimado_partida = pv.datahora_estimado_partida
           WHERE pv.cod_passageiro = ps.cod_passageiro
       ), '[]'::jsonb) AS voos
FROM passageiros ps
WHERE ps.cod_passageiro = CAST(? AS INTEGER);
```

##### 18. getBaggageReceipt: comprovante de bagagem (RF14)

**Arquivo:** `getBaggageReceipt.sql`, que chama a função `fn_comprovante_bagagem`
(`queries/operations.sql`).

**Enunciado:** busca o comprovante de uma bagagem pela etiqueta, para reimpressão. Mostra
passageiro (com CPF mascarado), voo, rota, assento, peso, status da bagagem, horário do registro e
total de bagagens do passageiro naquele voo. A função só lê dados (`STABLE`).

**Parâmetros:** etiqueta da bagagem.

```sql
SELECT * FROM fn_comprovante_bagagem(CAST(? AS VARCHAR));
```

Corpo da função:

```sql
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
```

---

#### Painel (visão geral)

##### 19. getDashboardSummary: indicadores do dia

**Arquivo:** `getDashboardSummary.sql`

**Enunciado:** calcula, em uma única linha, os indicadores do painel para uma data:

- total de voos do dia e quantidade por status;
- voos atrasados: status atual "atrasado" ou partida real mais de 15 minutos depois da prevista;
- voos cancelados;
- total de aeronaves e quantidade por status;
- quantidade de passageiros distintos com reserva não cancelada nos voos do dia.

**Parâmetros:** data.

```sql
WITH p AS (
    SELECT CAST(? AS DATE) AS data
),
voos_dia AS (
    SELECT v.cod_voo, v.datahora_estimado_partida, v.datahora_partida, s.status
    FROM voo v
    CROSS JOIN p
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE v.datahora_estimado_partida::date = p.data
),
frota AS (
    SELECT a.cod_aeronave, s.status
    FROM aeronaves a
    LEFT JOIN vw_status_atual_aeronave s ON s.cod_aeronave = a.cod_aeronave
)
SELECT
    (SELECT COUNT(*) FROM voos_dia) AS voos_dia,
    (SELECT COALESCE(jsonb_object_agg(x.status, x.qtd), '{}'::jsonb)
       FROM (SELECT COALESCE(status, 'sem_status') AS status, COUNT(*) AS qtd
               FROM voos_dia
              GROUP BY 1) x) AS voos_por_status,
    -- Atrasado: status atual "atrasado" ou partida real mais de 15 min após a prevista.
    (SELECT COUNT(*)
       FROM voos_dia
      WHERE status = 'atrasado'
         OR datahora_partida > datahora_estimado_partida + INTERVAL '15 minutes') AS voos_atrasados,
    (SELECT COUNT(*) FROM voos_dia WHERE status = 'cancelado') AS voos_cancelados,
    (SELECT COUNT(*) FROM frota) AS total_aeronaves,
    (SELECT COALESCE(jsonb_object_agg(x.status, x.qtd), '{}'::jsonb)
       FROM (SELECT COALESCE(status, 'sem_status') AS status, COUNT(*) AS qtd
               FROM frota
              GROUP BY 1) x) AS aeronaves_por_status,
    (SELECT COUNT(DISTINCT pv.cod_passageiro)
       FROM passageiro_voo pv
       JOIN voos_dia vd
         ON vd.cod_voo = pv.cod_voo
        AND vd.datahora_estimado_partida = pv.datahora_estimado_partida
      WHERE pv.status <> 'cancelado') AS passageiros_dia;
```

##### 20. getHourlyMovements: movimentos por hora

**Arquivo:** `getHourlyMovements.sql`

**Enunciado:** conta, para cada hora do dia (0 a 23), quantas partidas e quantas chegadas estão
previstas na data informada. Voos cancelados ficam de fora. Alimenta o gráfico de barras do painel.

**Parâmetros:** data.

```sql
WITH p AS (
    SELECT CAST(? AS DATE) AS data
),
voos_ativos AS (
    SELECT v.datahora_estimado_partida, v.datahora_estimado_chegada
    FROM voo v
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE COALESCE(s.status, '') <> 'cancelado'
)
SELECT h.hora,
       (SELECT COUNT(*)
          FROM voos_ativos va CROSS JOIN p
         WHERE va.datahora_estimado_partida::date = p.data
           AND EXTRACT(HOUR FROM va.datahora_estimado_partida) = h.hora) AS partidas,
       (SELECT COUNT(*)
          FROM voos_ativos va CROSS JOIN p
         WHERE va.datahora_estimado_chegada::date = p.data
           AND EXTRACT(HOUR FROM va.datahora_estimado_chegada) = h.hora) AS chegadas
FROM generate_series(0, 23) AS h(hora)
ORDER BY h.hora;
```

##### 21. getRecentActivity: atividade recente

**Arquivo:** `getRecentActivity.sql`

**Enunciado:** lista os registros de status mais recentes de voos e de aeronaves juntos, do mais
novo para o mais antigo, até o limite informado.

**Parâmetros:** quantidade máxima de registros.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS limite
)
SELECT e.*
FROM (
    SELECT 'voo' AS tipo,
           sv.datahora,
           sv.status,
           sv.descricao,
           sv.cod_voo,
           sv.datahora_estimado_partida,
           NULL::integer AS cod_aeronave,
           v.cod_aeroporto_origem || ' → ' || v.cod_aeroporto_destino AS detalhe
    FROM status_voo sv
    JOIN voo v
      ON v.cod_voo = sv.cod_voo
     AND v.datahora_estimado_partida = sv.datahora_estimado_partida
    UNION ALL
    SELECT 'aeronave',
           sa.datahora,
           sa.status,
           NULL,
           NULL,
           NULL,
           sa.cod_aeronave,
           m.fabricante || ' ' || m.modelo
    FROM status_aeronave sa
    JOIN aeronaves a ON a.cod_aeronave = sa.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
) e
ORDER BY e.datahora DESC, e.tipo
LIMIT (SELECT limite FROM p);
```

---

#### Relatórios

##### 22. getOccupancyReport: ocupação por rota e/ou modelo (RF15)

**Arquivo:** `getOccupancyReport.sql`

**Enunciado:** mede a taxa de ocupação dos voos em um intervalo de datas (inclusivo), agrupada por
rota, por modelo de aeronave ou por rota e modelo. Para cada grupo, mostra a quantidade de voos,
assentos ocupados, assentos ofertados e taxa de ocupação (%). Voos cancelados ficam de fora e só
reservas não canceladas contam como ocupadas.

**Parâmetros:** data inicial, data final, agrupamento (`rota`, `modelo` ou `rota_modelo`).

```sql
WITH p AS (
    SELECT CAST(? AS DATE)    AS inicio,
           CAST(? AS DATE)    AS fim,
           CAST(? AS VARCHAR) AS agrupamento
),
ocupacao_voo AS (
    SELECT v.cod_voo,
           v.datahora_estimado_partida,
           v.cod_aeroporto_origem,
           v.cod_aeroporto_destino,
           m.fabricante || ' ' || m.modelo AS modelo,
           m.qtd_assentos,
           COUNT(pv.cod_passageiro) FILTER (WHERE pv.status <> 'cancelado') AS ocupados
    FROM voo v
    JOIN p ON v.datahora_estimado_partida >= p.inicio
          AND v.datahora_estimado_partida < p.fim + 1
    JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    LEFT JOIN passageiro_voo pv
           ON pv.cod_voo = v.cod_voo
          AND pv.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE COALESCE(s.status, '') <> 'cancelado'
    GROUP BY v.cod_voo, v.datahora_estimado_partida, v.cod_aeroporto_origem,
             v.cod_aeroporto_destino, m.fabricante, m.modelo, m.qtd_assentos
)
SELECT CASE WHEN p.agrupamento IN ('rota', 'rota_modelo')
            THEN o.cod_aeroporto_origem || ' → ' || o.cod_aeroporto_destino END AS rota,
       CASE WHEN p.agrupamento IN ('modelo', 'rota_modelo')
            THEN o.modelo END AS modelo,
       COUNT(*)            AS qtd_voos,
       SUM(o.ocupados)     AS assentos_ocupados,
       SUM(o.qtd_assentos) AS assentos_ofertados,
       ROUND(100.0 * SUM(o.ocupados) / SUM(o.qtd_assentos), 1) AS taxa_ocupacao_pct
FROM ocupacao_voo o
CROSS JOIN p
GROUP BY 1, 2
ORDER BY taxa_ocupacao_pct DESC, rota, modelo;
```

##### 23. getDelayRanking: ranking de aeroportos por atrasos e cancelamentos (RF16)

**Arquivo:** `getDelayRanking.sql`

**Enunciado:** gera o ranking dos X aeroportos de origem com mais voos atrasados mais de Y minutos
e/ou cancelados, em um intervalo de datas (inclusivo). O critério escolhe o que conta como
ocorrência: só atrasados, só cancelados, ou ambos. Regras:

- um voo que ainda não decolou e está com status "atrasado" usa o horário atual como partida para
  calcular o atraso;
- voos cancelados não contam como atrasados;
- empates na última posição entram no resultado (`RANK()`).

**Parâmetros:** data inicial, data final, atraso mínimo em minutos (Y), critério (`atrasados`,
`cancelados` ou ambos), limite de posições (X).

```sql
WITH p AS (
    SELECT CAST(? AS DATE)    AS inicio,
           CAST(? AS DATE)    AS fim,
           CAST(? AS INTEGER) AS min_atraso,
           CAST(? AS VARCHAR) AS criterio,
           CAST(? AS INTEGER) AS limite
),
voos AS (
    SELECT v.cod_aeroporto_origem AS cod_icao,
           COALESCE(s.status = 'cancelado', false) AS cancelado,
           EXTRACT(EPOCH FROM (
               COALESCE(v.datahora_partida,
                        CASE WHEN s.status = 'atrasado' THEN LOCALTIMESTAMP END)
               - v.datahora_estimado_partida)) / 60 AS atraso_min
    FROM voo v
    JOIN p ON v.datahora_estimado_partida >= p.inicio
          AND v.datahora_estimado_partida < p.fim + 1
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
),
contagem AS (
    SELECT vo.cod_icao,
           COUNT(*) AS total_voos,
           COUNT(*) FILTER (WHERE NOT vo.cancelado AND vo.atraso_min > p.min_atraso) AS atrasados,
           COUNT(*) FILTER (WHERE vo.cancelado) AS cancelados
    FROM voos vo
    CROSS JOIN p
    GROUP BY vo.cod_icao
),
ranking AS (
    SELECT c.*,
           CASE p.criterio
               WHEN 'atrasados'  THEN c.atrasados
               WHEN 'cancelados' THEN c.cancelados
               ELSE c.atrasados + c.cancelados
           END AS ocorrencias
    FROM contagem c
    CROSS JOIN p
),
posicionado AS (
    SELECT RANK() OVER (ORDER BY r.ocorrencias DESC) AS posicao, r.*
    FROM ranking r
    WHERE r.ocorrencias > 0
)
SELECT po.posicao, po.cod_icao, a.nome, a.cidade,
       po.total_voos, po.atrasados, po.cancelados, po.ocorrencias
FROM posicionado po
JOIN aeroportos a ON a.cod_icao = po.cod_icao
CROSS JOIN p
WHERE po.posicao <= p.limite
ORDER BY po.posicao, po.cod_icao;
```

##### 24. getMaintenanceAverageByModel: média de dias de manutenção por modelo (RF17)

**Arquivo:** `getMaintenanceAverageByModel.sql`

**Enunciado:** calcula a média de dias de manutenção por tipo (modelo) de aeronave, com quantidade
de manutenções, mínimo e máximo de dias. Regras:

- só manutenções encerradas entram no cálculo;
- a duração é em dias de calendário, com contagem inclusiva;
- o tipo de manutenção é um filtro opcional;
- modelos sem nenhuma manutenção encerrada aparecem com média nula.

**Parâmetros:** tipo de manutenção (opcional).

```sql
WITH p AS (
    SELECT NULLIF(TRIM(CAST(? AS VARCHAR)), '') AS tipo_manutencao
)
SELECT m.cod_modelo_aeronave,
       m.fabricante,
       m.modelo,
       COUNT(ma.cod_manutencao) AS qtd_manutencoes,
       ROUND(AVG(COALESCE(ma.duracao_dias,
                          ma.data_fim::date - ma.data_inicio::date + 1)), 2) AS media_dias,
       MIN(COALESCE(ma.duracao_dias, ma.data_fim::date - ma.data_inicio::date + 1)) AS min_dias,
       MAX(COALESCE(ma.duracao_dias, ma.data_fim::date - ma.data_inicio::date + 1)) AS max_dias
FROM modelo_aeronave m
CROSS JOIN p
LEFT JOIN aeronaves a ON a.cod_modelo_aeronave = m.cod_modelo_aeronave
LEFT JOIN manutencao_aeronave ma
       ON ma.cod_aeronave = a.cod_aeronave
      AND ma.data_fim IS NOT NULL
      AND (p.tipo_manutencao IS NULL OR ma.tipo_manutencao = p.tipo_manutencao)
GROUP BY m.cod_modelo_aeronave, m.fabricante, m.modelo
ORDER BY media_dias DESC NULLS LAST, m.cod_modelo_aeronave;
```

##### 25. getAircraftAboveMaintenanceAverage: aeronaves acima da média de manutenção (RF18)

**Arquivo:** `getAircraftAboveMaintenanceAverage.sql`

**Enunciado:** lista as aeronaves cujo total de dias em manutenção no último ano passa da média da
frota, e mostra quantos dias cada uma está acima da média. Regras:

- a janela é de um ano até a data de referência (vazia = hoje);
- os dias de cada manutenção são recortados à janela, com contagem inclusiva;
- manutenções ainda abertas contam até a data de referência;
- a média considera todas as aeronaves, inclusive as que tiveram 0 dias.

**Parâmetros:** data de referência (opcional).

```sql
WITH p AS (
    SELECT COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS DATE), CURRENT_DATE) AS fim
),
janela AS (
    SELECT (fim - INTERVAL '1 year')::date AS inicio, fim FROM p
),
dias AS (
    SELECT a.cod_aeronave,
           a.cod_modelo_aeronave,
           COUNT(ma.cod_manutencao) AS qtd_manutencoes,
           -- LEAST/GREATEST ignoram NULL: sem o FILTER, uma aeronave sem
           -- manutenção (linha nula do LEFT JOIN) somaria a janela inteira.
           COALESCE(SUM(
               LEAST(COALESCE(ma.data_fim::date, j.fim), j.fim)
               - GREATEST(ma.data_inicio::date, j.inicio) + 1
           ) FILTER (WHERE ma.cod_manutencao IS NOT NULL), 0) AS dias_manutencao
    FROM aeronaves a
    CROSS JOIN janela j
    LEFT JOIN manutencao_aeronave ma
           ON ma.cod_aeronave = a.cod_aeronave
          AND ma.data_inicio::date <= j.fim
          AND COALESCE(ma.data_fim::date, j.fim) >= j.inicio
    GROUP BY a.cod_aeronave, a.cod_modelo_aeronave
),
media AS (
    SELECT AVG(dias_manutencao) AS media_frota FROM dias
)
SELECT d.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo,
       d.qtd_manutencoes,
       d.dias_manutencao,
       ROUND(md.media_frota, 2)                     AS media_frota,
       ROUND(d.dias_manutencao - md.media_frota, 2) AS dias_acima_media,
       j.inicio AS janela_inicio,
       j.fim    AS janela_fim
FROM dias d
CROSS JOIN media md
CROSS JOIN janela j
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = d.cod_modelo_aeronave
WHERE d.dias_manutencao > md.media_frota
ORDER BY dias_acima_media DESC, d.cod_aeronave;
```



<div style="page-break-after: always;"></div>

## 7. Uso de ferramentas de IA

*(TODO: revisar e completar este texto.)*

**Ferramentas utilizadas:** github copilot (usando modelos dinâmicos - modelos utilizados: GPT astra, Claude Opus 5.5, Grok, entre outros). Claude Code com modelo Opus 5.5. Chat Gpt Codex com modelo Astra 6.2.

**Como a IA generativa foi usada:**  Após o levantamento dos requisitos funcionais, criação do modelo EER, e a decisão da arquitetura e stack que seria utilizada para o projeto. Após isso escrevemos as consultas sql que fáriamos em arquivos .sql, utilizando IAs para conferir após finalizar os testes no banco de dados. Por final, criamos uma especificação detalhada de todo o projeto, os objetivos, e como gostariamos que ele fosse feito, e com a base do backend já feita, pedimos para o Claude Code gera-la. No final também usamos o Claude code para gerar o arquivo de popular

**Exemplos de prompts utilizados:**

Contexto 1:
> PROMPT 1: 'Leia as specs, leia o repository e implemente tudo que falta. separe cada feature em um commit separado (não precisa fazer push dos commits). Um commit deve conter uma feature inteira funcional e não deve quebrar o codigo, para que todos os commits sejam production-ready.'

Contexto 2:
> PROMPT 1: 'Cria um script em python agora, para popular o nosso banco de dados, partindo de 2020-01-01 até hoje em dia, com um certo nível de aleatorieedade para ficar interessante, mas de uma forma que possibilite mostrar todas as queries que fizemos. Como temos algumas consultas baseadas em anos, talvez seja interessante também termos diferenças relevantes entre anos que podem ser impactadas por fatos reais que você queira adicionar (como por exemplo a pandemia, numa escala internacional guerras - mas não lembro se nosso sistema ira contemplar cenários internacionais, verifique isso antes - ou apenas uma mudança de estratégia da empresa em relação a épocas do anos, destinos que estão mais no hype, coisas assim.)'

> PROMPT 2: 'Vai ter que alterar o script que popula os dados para o seguinte, não pode gerar nomes repetidos, pode adicionar mais nomes e sobrenomes e usar até dois sobrenomes. Além disso tem que ter os voos planejados para 6 meses seguintes do dia atual (pode fazer até 01/06/2027).'

**Supervisão humana:**

Como pedimos para o agente separar em commits funcionais a implementação o que fizemos foi ir puxando um commit por vez da branch em que o modelo trabalhou para a branch maain, e validando o código, os testes (quando cabia), e o resultado final. Após validar cada commit por si só, o codigo era uma peça única funcional.
