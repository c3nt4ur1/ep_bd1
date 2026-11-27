-- Dados de um voo, identificado por (cod_voo, datahora_estimado_partida).
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_chegada,
       v.datahora_embarque,
       v.datahora_partida,
       v.datahora_chegada,
       v.cod_aeroporto_origem,  o.nome AS nome_origem,  o.cidade AS cidade_origem,
       v.cod_aeroporto_destino, d.nome AS nome_destino, d.cidade AS cidade_destino,
       v.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo_aeronave,
       m.qtd_assentos,
       s.status    AS status_atual,
       s.datahora  AS datahora_status,
       s.descricao AS descricao_status,
       ROUND(EXTRACT(EPOCH FROM (v.datahora_partida - v.datahora_estimado_partida)) / 60)
           AS atraso_partida_min,
       fn_distancia_km(v.cod_aeroporto_origem, v.cod_aeroporto_destino) AS distancia_km,
       v.observacoes
FROM voo v
JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
JOIN aeroportos o ON o.cod_icao = v.cod_aeroporto_origem
JOIN aeroportos d ON d.cod_icao = v.cod_aeroporto_destino
JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida;
