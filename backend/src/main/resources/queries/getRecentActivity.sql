-- Últimos registros de status de voos e aeronaves.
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
