-- RF17: média de dias de manutenção por tipo de aeronave (modelo_aeronave,
-- decisão 2 do README das specs). Só manutenções encerradas entram na média;
-- duração em dias de calendário, contagem inclusiva. O tipo de manutenção é um
-- filtro opcional. Modelos sem manutenção encerrada aparecem com média nula.
WITH p AS (
    SELECT NULLIF(TRIM(CAST(? AS VARCHAR)), '') AS tipo_manutencao
)
SELECT m.cod_modelo_aeronave,
       m.fabricante,
       m.modelo,
       COUNT(ma.cod_manutencao) AS qtd_manutencoes,
       ROUND(AVG(COALESCE(ma.duracao_dias,
                          ma.data_fim::date - ma.data_inicio::date + 1)), 2) AS media_dias,
       MIN(COALESCE(ma.duracao_dias, ma.data_fim::date - ma.data_inicio::date + 1)) AS min_dias,
       MAX(COALESCE(ma.duracao_dias, ma.data_fim::date - ma.data_inicio::date + 1)) AS max_dias
FROM modelo_aeronave m
CROSS JOIN p
LEFT JOIN aeronaves a ON a.cod_modelo_aeronave = m.cod_modelo_aeronave
LEFT JOIN manutencao_aeronave ma
       ON ma.cod_aeronave = a.cod_aeronave
      AND ma.data_fim IS NOT NULL
      AND (p.tipo_manutencao IS NULL OR ma.tipo_manutencao = p.tipo_manutencao)
GROUP BY m.cod_modelo_aeronave, m.fabricante, m.modelo
ORDER BY media_dias DESC NULLS LAST, m.cod_modelo_aeronave;
