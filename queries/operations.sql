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
