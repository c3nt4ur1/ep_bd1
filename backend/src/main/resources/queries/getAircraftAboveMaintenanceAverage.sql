-- RF18: aeronaves cujo total de dias de manutenção no último ano excede a média
-- da frota (decisão 3 do README das specs). Janela = [referência - 1 ano,
-- referência]; referência vazia = hoje. Os dias de cada manutenção são recortados
-- à janela (contagem inclusiva) e manutenções abertas contam até a referência.
-- A média considera todas as aeronaves, inclusive as com 0 dias.
WITH p AS (
    SELECT COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS DATE), CURRENT_DATE) AS fim
),
janela AS (
    SELECT (fim - INTERVAL '1 year')::date AS inicio, fim FROM p
),
dias AS (
    SELECT a.cod_aeronave,
           a.cod_modelo_aeronave,
           COUNT(ma.cod_manutencao) AS qtd_manutencoes,
           -- LEAST/GREATEST ignoram NULL: sem o FILTER, uma aeronave sem
           -- manutenção (linha nula do LEFT JOIN) somaria a janela inteira.
           COALESCE(SUM(
               LEAST(COALESCE(ma.data_fim::date, j.fim), j.fim)
               - GREATEST(ma.data_inicio::date, j.inicio) + 1
           ) FILTER (WHERE ma.cod_manutencao IS NOT NULL), 0) AS dias_manutencao
    FROM aeronaves a
    CROSS JOIN janela j
    LEFT JOIN manutencao_aeronave ma
           ON ma.cod_aeronave = a.cod_aeronave
          AND ma.data_inicio::date <= j.fim
          AND COALESCE(ma.data_fim::date, j.fim) >= j.inicio
    GROUP BY a.cod_aeronave, a.cod_modelo_aeronave
),
media AS (
    SELECT AVG(dias_manutencao) AS media_frota FROM dias
)
SELECT d.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo,
       d.qtd_manutencoes,
       d.dias_manutencao,
       ROUND(md.media_frota, 2)                     AS media_frota,
       ROUND(d.dias_manutencao - md.media_frota, 2) AS dias_acima_media,
       j.inicio AS janela_inicio,
       j.fim    AS janela_fim
FROM dias d
CROSS JOIN media md
CROSS JOIN janela j
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = d.cod_modelo_aeronave
WHERE d.dias_manutencao > md.media_frota
ORDER BY dias_acima_media DESC, d.cod_aeronave;
