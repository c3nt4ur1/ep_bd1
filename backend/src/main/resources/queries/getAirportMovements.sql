-- RF02: partidas e chegadas de um aeroporto numa data. A partida conta pela data
-- da partida prevista e a chegada pela data da chegada prevista (um voo noturno
-- pode partir num dia e chegar no outro).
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
