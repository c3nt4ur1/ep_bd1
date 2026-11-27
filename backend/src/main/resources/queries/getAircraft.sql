-- Dados de uma aeronave: modelo, status atual e manutenção em aberto (se houver).
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_aeronave
)
SELECT a.cod_aeronave,
       a.ano_fabricacao,
       a.observacoes,
       m.cod_modelo_aeronave,
       m.fabricante,
       m.modelo,
       m.qtd_assentos,
       m.capacidade_carga,
       m.autonomia_km,
       s.status   AS status_atual,
       s.datahora AS datahora_status,
       ma.cod_manutencao  AS cod_manutencao_aberta,
       ma.tipo_manutencao AS tipo_manutencao_aberta,
       ma.descricao       AS descricao_manutencao_aberta,
       ma.data_inicio     AS inicio_manutencao_aberta
FROM aeronaves a
JOIN p ON a.cod_aeronave = p.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave s ON s.cod_aeronave = a.cod_aeronave
LEFT JOIN manutencao_aeronave ma
       ON ma.cod_aeronave = a.cod_aeronave
      AND ma.data_fim IS NULL;
