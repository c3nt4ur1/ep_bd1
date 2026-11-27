-- RF01: voos por data, rota, aeroporto e/ou status. Filtros vazios são ignorados.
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
