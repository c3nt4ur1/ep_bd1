-- Todos os registros de status de um voo, em ordem cronológica.
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT sv.cod_status_voo, sv.status, sv.datahora, sv.descricao
FROM status_voo sv
JOIN p ON sv.cod_voo = p.cod_voo AND sv.datahora_estimado_partida = p.partida
ORDER BY sv.datahora, sv.cod_status_voo;
