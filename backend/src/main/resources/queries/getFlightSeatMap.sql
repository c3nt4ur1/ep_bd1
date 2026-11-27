-- RF07: mapa de assentos do voo (layout de fn_layout_assentos) com o ocupante de cada assento.
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
),
alvo AS (
    SELECT v.cod_voo, v.datahora_estimado_partida, m.qtd_assentos
    FROM voo v
    JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
    JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
)
SELECT l.assento, l.fileira, l.letra,
       pv.cod_passageiro, ps.nome, pv.status,
       pv.cod_passageiro IS NOT NULL AS ocupado
FROM alvo
CROSS JOIN LATERAL fn_layout_assentos(alvo.qtd_assentos) l
LEFT JOIN passageiro_voo pv
       ON pv.cod_voo = alvo.cod_voo
      AND pv.datahora_estimado_partida = alvo.datahora_estimado_partida
      AND pv.assento = l.assento
      AND pv.status <> 'cancelado'
LEFT JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
ORDER BY l.fileira, l.letra;
