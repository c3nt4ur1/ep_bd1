-- RF15: ocupação agrupada por rota, modelo ou rota e modelo, num intervalo de
-- datas inclusivo. Voos cancelados ficam fora; ocupado = reserva não cancelada.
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
