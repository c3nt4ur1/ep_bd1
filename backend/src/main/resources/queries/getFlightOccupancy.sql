-- RF07: ocupação de um voo. Passageiros no_show contam como ocupados (o assento foi vendido).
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
