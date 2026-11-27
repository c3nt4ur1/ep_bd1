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
