-- RF07/RF11: passageiros de um voo, com assento, status e bagagens.
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade,
       pv.assento, pv.status, pv.datahora_checkin,
       COUNT(b.etiqueta)        AS qtd_bagagens,
       COALESCE(SUM(b.peso), 0) AS peso_bagagens
FROM passageiro_voo pv
JOIN p ON pv.cod_voo = p.cod_voo AND pv.datahora_estimado_partida = p.partida
JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
LEFT JOIN bagagem b
       ON b.cod_passageiro = pv.cod_passageiro
      AND b.cod_voo = pv.cod_voo
      AND b.datahora_estimado_partida = pv.datahora_estimado_partida
GROUP BY ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade,
         pv.assento, pv.status, pv.datahora_checkin
ORDER BY pv.assento NULLS LAST, ps.nome;
