-- Cartão de embarque existente para reimpressão (passageiro, voo e partida).
SELECT ps.cod_passageiro,
       ps.nome,
       v.cod_voo,
       v.datahora_estimado_partida,
       v.cod_aeroporto_origem AS origem,
       v.cod_aeroporto_destino AS destino,
       pv.assento,
       pv.datahora_checkin,
       v.datahora_embarque
FROM passageiro_voo pv
JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
JOIN voo v
  ON v.cod_voo = pv.cod_voo
 AND v.datahora_estimado_partida = pv.datahora_estimado_partida
WHERE pv.cod_passageiro = CAST(? AS INTEGER)
  AND pv.cod_voo = CAST(? AS INTEGER)
  AND pv.datahora_estimado_partida = CAST(? AS TIMESTAMP)
  AND pv.datahora_checkin IS NOT NULL
  AND pv.status IN ('realizou_checkin', 'embarcou', 'no_show');
