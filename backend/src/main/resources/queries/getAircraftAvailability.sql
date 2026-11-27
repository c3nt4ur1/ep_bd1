-- RF03: disponibilidade de uma aeronave (ou de toda a frota, com o código vazio)
-- num período. Disponível = status atual em_operacao, sem manutenção e sem voo não
-- cancelado sobrepostos ao período. Não considera a posição geográfica da
-- aeronave nem o tempo mínimo de solo entre voos.
WITH p AS (
    SELECT CAST(NULLIF(CAST(? AS VARCHAR), '') AS INTEGER) AS cod_aeronave,
           CAST(? AS TIMESTAMP) AS inicio,
           CAST(? AS TIMESTAMP) AS fim
),
voos_periodo AS (
    SELECT v.cod_voo, v.cod_aeronave,
           v.datahora_estimado_partida, v.datahora_estimado_chegada,
           v.cod_aeroporto_origem, v.cod_aeroporto_destino,
           s.status AS status_voo
    FROM voo v
    CROSS JOIN p
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE v.datahora_estimado_partida < p.fim
      AND v.datahora_estimado_chegada > p.inicio
      AND COALESCE(s.status, '') <> 'cancelado'
),
manut_periodo AS (
    SELECT ma.cod_aeronave
    FROM manutencao_aeronave ma
    CROSS JOIN p
    WHERE ma.data_inicio < p.fim
      AND COALESCE(ma.data_fim, 'infinity'::timestamp) > p.inicio
)
SELECT a.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo,
       m.qtd_assentos,
       sa.status AS status_atual,
       (SELECT COUNT(*) FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave) AS voos_no_periodo,
       EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave) AS manutencao_no_periodo,
       COALESCE(sa.status = 'em_operacao', false)
       AND NOT EXISTS (SELECT 1 FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave)
       AND NOT EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave)
           AS disponivel,
       COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'cod_voo', vp.cod_voo,
                      'datahora_estimado_partida', vp.datahora_estimado_partida,
                      'datahora_estimado_chegada', vp.datahora_estimado_chegada,
                      'origem', vp.cod_aeroporto_origem,
                      'destino', vp.cod_aeroporto_destino,
                      'status', vp.status_voo)
                  ORDER BY vp.datahora_estimado_partida)
           FROM voos_periodo vp
           WHERE vp.cod_aeronave = a.cod_aeronave
       ), '[]'::jsonb) AS voos
FROM aeronaves a
CROSS JOIN p
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave sa ON sa.cod_aeronave = a.cod_aeronave
WHERE p.cod_aeronave IS NULL OR a.cod_aeronave = p.cod_aeronave
ORDER BY disponivel DESC, a.cod_aeronave;
