-- RF10: linha do tempo de uma aeronave (voos, manutenções e mudanças de status),
-- opcionalmente limitada a um período. "planejado" marca eventos futuros.
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_aeronave,
           COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP), '-infinity'::timestamp) AS inicio,
           COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP), 'infinity'::timestamp)  AS fim
),
eventos AS (
    SELECT 'voo' AS tipo,
           COALESCE(v.datahora_partida, v.datahora_estimado_partida) AS inicio,
           COALESCE(v.datahora_chegada, v.datahora_estimado_chegada) AS fim,
           v.cod_voo || ' ' || v.cod_aeroporto_origem || ' → ' || v.cod_aeroporto_destino AS descricao,
           s.status AS situacao,
           v.cod_voo,
           v.datahora_estimado_partida
    FROM voo v
    JOIN p ON v.cod_aeronave = p.cod_aeronave
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    UNION ALL
    SELECT 'manutencao',
           ma.data_inicio,
           ma.data_fim,
           ma.tipo_manutencao || COALESCE(': ' || ma.descricao, ''),
           CASE WHEN ma.data_fim IS NULL THEN 'aberta' ELSE 'encerrada' END,
           NULL,
           NULL
    FROM manutencao_aeronave ma
    JOIN p ON ma.cod_aeronave = p.cod_aeronave
    UNION ALL
    SELECT 'status', sa.datahora, NULL, sa.status, sa.status, NULL, NULL
    FROM status_aeronave sa
    JOIN p ON sa.cod_aeronave = p.cod_aeronave
)
SELECT e.*, e.inicio > LOCALTIMESTAMP AS planejado
FROM eventos e
CROSS JOIN p
WHERE e.inicio BETWEEN p.inicio AND p.fim
ORDER BY e.inicio, e.tipo;
