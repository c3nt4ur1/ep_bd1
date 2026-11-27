-- Partidas e chegadas previstas por hora na data informada (voos cancelados ficam fora).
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
