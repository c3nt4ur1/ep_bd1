# 06 — Relatórios (RF15, RF16, RF17, RF18)

Somente leitura. Intervalos de datas são inclusivos nas duas pontas
(`partida >= inicio AND partida < fim + 1`).

## RF15 — Ocupação por rota e/ou modelo, em intervalo de datas

**Consulta:** `getOccupancyReport`

| Ordem | Parâmetro | Tipo | Obrigatório | Valores |
|---|---|---|---|---|
| 1 | `inicio` | `YYYY-MM-DD` | sim | |
| 2 | `fim` | `YYYY-MM-DD` | sim | |
| 3 | `agrupamento` | texto | sim | `rota`, `modelo`, `rota_modelo` |

Regras: voos cancelados ficam fora; ocupado = `passageiro_voo.status <> 'cancelado'`
(mesma regra de `getFlightOccupancy`, spec 05).

```sql
WITH p AS (
    SELECT CAST(? AS DATE) AS inicio,
           CAST(? AS DATE) AS fim,
           CAST(? AS VARCHAR) AS agrupamento
),
ocupacao_voo AS (
    SELECT v.cod_voo, v.datahora_estimado_partida,
           v.cod_aeroporto_origem, v.cod_aeroporto_destino,
           m.fabricante || ' ' || m.modelo AS modelo,
           m.qtd_assentos,
           COUNT(pv.cod_passageiro) FILTER (WHERE pv.status <> 'cancelado') AS ocupados
    FROM voo v
    JOIN p ON v.datahora_estimado_partida >= p.inicio
          AND v.datahora_estimado_partida < p.fim + 1
    JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    LEFT JOIN vw_status_atual_voo s USING (cod_voo, datahora_estimado_partida)
    LEFT JOIN passageiro_voo pv
           ON pv.cod_voo = v.cod_voo
          AND pv.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE COALESCE(s.status, '') <> 'cancelado'
    GROUP BY v.cod_voo, v.datahora_estimado_partida, v.cod_aeroporto_origem,
             v.cod_aeroporto_destino, m.fabricante, m.modelo, m.qtd_assentos
)
SELECT CASE WHEN p.agrupamento IN ('rota', 'rota_modelo')
            THEN o.cod_aeroporto_origem || ' → ' || o.cod_aeroporto_destino END AS rota,
       CASE WHEN p.agrupamento IN ('modelo', 'rota_modelo')
            THEN o.modelo END AS modelo,
       COUNT(*)            AS qtd_voos,
       SUM(o.ocupados)     AS assentos_ocupados,
       SUM(o.qtd_assentos) AS assentos_ofertados,
       ROUND(100.0 * SUM(o.ocupados) / SUM(o.qtd_assentos), 1) AS taxa_ocupacao_pct
FROM ocupacao_voo o
CROSS JOIN p
GROUP BY 1, 2
ORDER BY taxa_ocupacao_pct DESC, rota, modelo;
```

Um valor de `agrupamento` fora da lista deve ser rejeitado no front-end (o SQL
agruparia tudo numa linha só).

**Critérios de aceite** (21/10/2026 a 22/10/2026):

- `agrupamento = modelo`: "Airbus A320neo" com 3 voos (5001, 5007, 5009),
  6 ocupados de 558, 1,1%; "Boeing 737-800" com 2 voos (5002, 5008), 5 de 378, 1,3%.
- O voo 5006 (cancelado) não aparece em nenhum agrupamento.
- `agrupamento = rota`: 8 linhas, uma por rota.

## RF16 — Ranking de aeroportos por atrasos e/ou cancelamentos

**Consulta:** `getDelayRanking`

| Ordem | Parâmetro | Tipo | Obrigatório | Observação |
|---|---|---|---|---|
| 1 | `inicio` | `YYYY-MM-DD` | sim | |
| 2 | `fim` | `YYYY-MM-DD` | sim | |
| 3 | `min_atraso` | inteiro (minutos) | sim | o Y do requisito |
| 4 | `criterio` | texto | sim | `atrasados`, `cancelados`, `ambos` |
| 5 | `limite` | inteiro | sim | o X do requisito |

Definições:

- O voo é contado no aeroporto de **origem** (atraso de partida).
- Atraso: `datahora_partida - datahora_estimado_partida`. Voos ainda não decolados
  com status atual `atrasado` usam `LOCALTIMESTAMP` no lugar da partida real.
- Cancelado: status atual `cancelado`. Voos cancelados não contam como atrasados.
- Empates na posição limite são incluídos (`RANK() <= limite`).

```sql
WITH p AS (
    SELECT CAST(? AS DATE)    AS inicio,
           CAST(? AS DATE)    AS fim,
           CAST(? AS INTEGER) AS min_atraso,
           CAST(? AS VARCHAR) AS criterio,
           CAST(? AS INTEGER) AS limite
),
voos AS (
    SELECT v.cod_aeroporto_origem AS cod_icao,
           COALESCE(s.status = 'cancelado', false) AS cancelado,
           EXTRACT(EPOCH FROM (
               COALESCE(v.datahora_partida,
                        CASE WHEN s.status = 'atrasado' THEN LOCALTIMESTAMP END)
               - v.datahora_estimado_partida)) / 60 AS atraso_min
    FROM voo v
    JOIN p ON v.datahora_estimado_partida >= p.inicio
          AND v.datahora_estimado_partida < p.fim + 1
    LEFT JOIN vw_status_atual_voo s USING (cod_voo, datahora_estimado_partida)
),
contagem AS (
    SELECT vo.cod_icao,
           COUNT(*) AS total_voos,
           COUNT(*) FILTER (WHERE NOT vo.cancelado AND vo.atraso_min > p.min_atraso) AS atrasados,
           COUNT(*) FILTER (WHERE vo.cancelado) AS cancelados
    FROM voos vo
    CROSS JOIN p
    GROUP BY vo.cod_icao
),
ranking AS (
    SELECT c.*,
           CASE p.criterio
               WHEN 'atrasados'  THEN c.atrasados
               WHEN 'cancelados' THEN c.cancelados
               ELSE c.atrasados + c.cancelados
           END AS ocorrencias
    FROM contagem c
    CROSS JOIN p
),
posicionado AS (
    SELECT RANK() OVER (ORDER BY r.ocorrencias DESC) AS posicao, r.*
    FROM ranking r
    WHERE r.ocorrencias > 0
)
SELECT po.posicao, po.cod_icao, a.nome, a.cidade,
       po.total_voos, po.atrasados, po.cancelados, po.ocorrencias
FROM posicionado po
JOIN aeroportos a ON a.cod_icao = po.cod_icao
CROSS JOIN p
WHERE po.posicao <= p.limite
ORDER BY po.posicao, po.cod_icao;
```

**Critérios de aceite** (21/10/2026 a 22/10/2026, `limite = 5`):

- `criterio = cancelados`: só SBCF (voo 5006).
- `criterio = atrasados`, `min_atraso = 5`: SBGR (5001, 7 min), SBBR (5003) e SBGL
  (5009), todos na posição 1. O voo 5004 (5 min) não conta.
- `criterio = atrasados`, `min_atraso = 10`: SBGR sai do ranking.
- `criterio = ambos`, `min_atraso = 5`: SBGR, SBBR, SBGL e SBCF.

## RF17 — Média de dias de manutenção por tipo de aeronave

**Consulta:** `getMaintenanceAverageByModel`

"Tipo de aeronave" = `modelo_aeronave` (decisão 2 do README). Parâmetro opcional
`tipo_manutencao` filtra por tipo de manutenção. Só manutenções encerradas entram
na média.

```sql
WITH p AS (
    SELECT NULLIF(?, '') AS tipo_manutencao
)
SELECT m.cod_modelo_aeronave, m.fabricante, m.modelo,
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
```

Modelos sem manutenção encerrada aparecem com `qtd_manutencoes = 0` e
`media_dias` nulo (o front-end mostra "sem dados").

**Critérios de aceite:**

- Airbus A321neo: 1 manutenção, média 4,00.
- Boeing 737-800: 1 manutenção, média 3,00.
- As manutenções abertas (1003, 1006, 1008) não entram na média.

## RF18 — Aeronaves acima da média de dias de manutenção no último ano

**Consulta:** `getAircraftAboveMaintenanceAverage`

Parâmetro opcional `data_referencia` (`YYYY-MM-DD`, padrão `CURRENT_DATE`). A
janela é `[data_referencia - 1 ano, data_referencia]`.

Definições (decisão 3 do README):

- Dias de manutenção de uma aeronave = soma dos dias de cada manutenção recortados
  à janela (contagem inclusiva). Manutenções abertas contam até `data_referencia`.
- Média = média desses totais sobre **todas** as aeronaves, incluindo as com 0 dias.
- Resultado: aeronaves com total estritamente maior que a média.

```sql
WITH p AS (
    SELECT COALESCE(CAST(NULLIF(?, '') AS DATE), CURRENT_DATE) AS fim
),
janela AS (
    SELECT (fim - INTERVAL '1 year')::date AS inicio, fim FROM p
),
dias AS (
    SELECT a.cod_aeronave, a.cod_modelo_aeronave,
           COUNT(ma.cod_manutencao) AS qtd_manutencoes,
           COALESCE(SUM(
               LEAST(COALESCE(ma.data_fim::date, j.fim), j.fim)
               - GREATEST(ma.data_inicio::date, j.inicio) + 1
           ), 0) AS dias_manutencao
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
       ROUND(md.media_frota, 2)                    AS media_frota,
       ROUND(d.dias_manutencao - md.media_frota, 2) AS dias_acima_media
FROM dias d
CROSS JOIN media md
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = d.cod_modelo_aeronave
WHERE d.dias_manutencao > md.media_frota
ORDER BY dias_acima_media DESC, d.cod_aeronave;
```

Variação possível (se o grupo preferir comparar dentro do mesmo modelo): trocar
`media` por `AVG(dias_manutencao) OVER (PARTITION BY cod_modelo_aeronave)`.

**Critérios de aceite:**

- `data_referencia = 2026-10-21`: totais 1002 = 3, 1003 = 2, 1004 = 4, 1006 = 2,
  1008 = 21, demais = 0; média da frota 4,00; resultado só a 1008 (17,00 acima).
- `data_referencia = 2026-11-27`: as manutenções abertas crescem (1003 = 39,
  1006 = 39, 1008 = 58); média 17,88; resultado 1008, 1003 e 1006.
