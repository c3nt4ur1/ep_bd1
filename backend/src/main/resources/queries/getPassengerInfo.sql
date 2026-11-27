-- RF12: perfil de um passageiro (pelo código) com o histórico de voos, o status
-- atual de cada voo e as bagagens do passageiro em cada um.
SELECT ps.cod_passageiro,
       ps.nome,
       ps.cpf,
       ps.data_nascimento,
       ps.nacionalidade,
       COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'cod_voo', pv.cod_voo,
                      'datahora_estimado_partida', v.datahora_estimado_partida,
                      'datahora_estimado_chegada', v.datahora_estimado_chegada,
                      'origem', v.cod_aeroporto_origem,
                      'destino', v.cod_aeroporto_destino,
                      'assento', pv.assento,
                      'status', pv.status,
                      'datahora_checkin', pv.datahora_checkin,
                      'status_voo', s.status,
                      'bagagens', COALESCE((
                          SELECT jsonb_agg(jsonb_build_object(
                                     'etiqueta', b.etiqueta,
                                     'peso', b.peso,
                                     'status', b.status)
                                 ORDER BY b.etiqueta)
                          FROM bagagem b
                          WHERE b.cod_passageiro = pv.cod_passageiro
                            AND b.cod_voo = pv.cod_voo
                            AND b.datahora_estimado_partida = pv.datahora_estimado_partida
                      ), '[]'::jsonb))
                  ORDER BY v.datahora_estimado_partida, pv.cod_voo)
           FROM passageiro_voo pv
           JOIN voo v
             ON v.cod_voo = pv.cod_voo
            AND v.datahora_estimado_partida = pv.datahora_estimado_partida
           LEFT JOIN vw_status_atual_voo s
                  ON s.cod_voo = pv.cod_voo
                 AND s.datahora_estimado_partida = pv.datahora_estimado_partida
           WHERE pv.cod_passageiro = ps.cod_passageiro
       ), '[]'::jsonb) AS voos
FROM passageiros ps
WHERE ps.cod_passageiro = CAST(? AS INTEGER);
