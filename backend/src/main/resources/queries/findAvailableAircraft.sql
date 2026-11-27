-- RF04: aeronaves candidatas para assumir um voo, com o motivo de cada uma estar
-- ou não apta. Usa as mesmas regras de fn_trocar_aeronave.
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
),
alvo AS (
    SELECT v.cod_voo,
           v.datahora_estimado_partida,
           v.datahora_estimado_chegada,
           v.cod_aeronave,
           COALESCE(s.status, 'programado') AS status_voo,
           fn_distancia_km(v.cod_aeroporto_origem, v.cod_aeroporto_destino) AS distancia_km,
           (SELECT COUNT(*)
              FROM passageiro_voo pv
             WHERE pv.cod_voo = v.cod_voo
               AND pv.datahora_estimado_partida = v.datahora_estimado_partida
               AND pv.status <> 'cancelado') AS passageiros_ativos
    FROM voo v
    JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
),
candidatas AS (
    SELECT a.cod_aeronave,
           m.fabricante || ' ' || m.modelo AS modelo,
           m.qtd_assentos,
           m.autonomia_km,
           sa.status AS status_atual,
           alvo.status_voo,
           alvo.distancia_km,
           alvo.passageiros_ativos,
           a.cod_aeronave = alvo.cod_aeronave AS atual,
           conflito.cod_voo                   AS voo_conflitante,
           conflito.datahora_estimado_partida AS partida_conflitante,
           conflito.datahora_estimado_chegada AS chegada_conflitante
    FROM aeronaves a
    CROSS JOIN alvo
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    LEFT JOIN vw_status_atual_aeronave sa ON sa.cod_aeronave = a.cod_aeronave
    LEFT JOIN LATERAL (
        SELECT o.cod_voo, o.datahora_estimado_partida, o.datahora_estimado_chegada
        FROM voo o
        LEFT JOIN vw_status_atual_voo os
               ON os.cod_voo = o.cod_voo
              AND os.datahora_estimado_partida = o.datahora_estimado_partida
        WHERE o.cod_aeronave = a.cod_aeronave
          AND NOT (o.cod_voo = alvo.cod_voo AND o.datahora_estimado_partida = alvo.datahora_estimado_partida)
          AND COALESCE(os.status, '') <> 'cancelado'
          AND o.datahora_estimado_partida < alvo.datahora_estimado_chegada
          AND o.datahora_estimado_chegada > alvo.datahora_estimado_partida
        ORDER BY o.datahora_estimado_partida
        LIMIT 1
    ) conflito ON true
),
avaliadas AS (
    SELECT c.*,
           CASE
               WHEN c.status_voo NOT IN ('programado', 'atrasado')
                   THEN 'Voo ' || fn_rotulo_status(c.status_voo) || ': troca não permitida'
               WHEN c.atual
                   THEN 'Aeronave atual do voo'
               WHEN COALESCE(c.status_atual, '') <> 'em_operacao'
                   THEN 'Aeronave ' || fn_rotulo_status(c.status_atual)
               WHEN c.voo_conflitante IS NOT NULL
                   THEN 'Conflito com o voo ' || c.voo_conflitante || ' ('
                        || to_char(c.partida_conflitante, 'DD/MM HH24:MI') || ' a '
                        || to_char(c.chegada_conflitante, 'DD/MM HH24:MI') || ')'
               WHEN c.passageiros_ativos > c.qtd_assentos
                   THEN 'Capacidade insuficiente (' || c.qtd_assentos || ' assentos para '
                        || c.passageiros_ativos || ' passageiros)'
               WHEN c.distancia_km > c.autonomia_km
                   THEN 'Autonomia insuficiente (' || c.autonomia_km || ' km para uma rota de '
                        || c.distancia_km || ' km)'
           END AS motivo
    FROM candidatas c
)
SELECT av.cod_aeronave,
       av.modelo,
       av.qtd_assentos,
       av.autonomia_km,
       av.status_atual,
       av.distancia_km,
       av.passageiros_ativos,
       av.atual,
       av.voo_conflitante,
       av.motivo IS NULL AS apta,
       av.motivo
FROM avaliadas av
ORDER BY apta DESC, av.atual, av.cod_aeronave;
