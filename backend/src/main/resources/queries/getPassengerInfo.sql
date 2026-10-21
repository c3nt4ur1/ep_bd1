SELECT
    p.*,
    COALESCE(
        (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'cod_voo', pv.cod_voo,
                    'datahora_estimado_partida', v.datahora_estimado_partida,
                    'assento', pv.assento,
                    'status', pv.status
                )
                ORDER BY v.datahora_estimado_partida, pv.cod_voo
            )
            FROM passageiro_voo pv
            JOIN voo v
                ON v.cod_voo = pv.cod_voo
               AND v.datahora_estimado_partida = pv.datahora_estimado_partida
            WHERE pv.cod_passageiro = p.cod_passageiro
        ),
        '[]'::jsonb
    ) AS voos
FROM passageiros p
WHERE p.nome ILIKE ? OR CAST(p.cod_passageiro AS TEXT) = CAST(? AS TEXT);