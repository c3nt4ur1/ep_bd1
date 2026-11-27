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
