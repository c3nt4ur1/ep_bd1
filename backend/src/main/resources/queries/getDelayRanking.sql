-- RF16: ranking dos X aeroportos (de origem) com mais voos atrasados mais de Y
-- minutos e/ou cancelados, num intervalo de datas inclusivo. Voos ainda não
-- decolados com status atual "atrasado" usam o horário atual como partida;
-- cancelados não contam como atrasados. Empates na última posição entram.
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
