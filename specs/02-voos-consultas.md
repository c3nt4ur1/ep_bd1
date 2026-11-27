# 02 — Consultas de voos (RF01, RF02)

Somente leitura. Depende de `vw_status_atual_voo` (spec 01).

## RF01 — Consultar voos por data, rota ou aeroporto

**Consulta:** `searchFlights`

| Ordem | Parâmetro | Tipo | Obrigatório | Observação |
|---|---|---|---|---|
| 1 | `data` | `YYYY-MM-DD` | não | compara com a data da partida estimada |
| 2 | `origem` | ICAO | não | |
| 3 | `destino` | ICAO | não | origem + destino = rota |
| 4 | `aeroporto` | ICAO | não | voo com origem **ou** destino neste aeroporto |
| 5 | `status` | texto | não | um dos valores de `status_voo.status` |

Pelo menos um filtro deve ser informado (validação no front-end; o SQL aceita todos
vazios e lista tudo).

```sql
WITH p AS (
    SELECT CAST(NULLIF(?, '') AS DATE) AS data,
           UPPER(NULLIF(?, ''))        AS origem,
           UPPER(NULLIF(?, ''))        AS destino,
           UPPER(NULLIF(?, ''))        AS aeroporto,
           NULLIF(?, '')               AS status
)
SELECT v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_chegada,
       v.datahora_partida,
       v.datahora_chegada,
       v.cod_aeroporto_origem,  o.cidade AS cidade_origem,
       v.cod_aeroporto_destino, d.cidade AS cidade_destino,
       v.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo_aeronave,
       s.status AS status_atual,
       ROUND(EXTRACT(EPOCH FROM (v.datahora_partida - v.datahora_estimado_partida)) / 60)
           AS atraso_partida_min,
       v.observacoes
FROM voo v
CROSS JOIN p
JOIN aeroportos o ON o.cod_icao = v.cod_aeroporto_origem
JOIN aeroportos d ON d.cod_icao = v.cod_aeroporto_destino
JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida
WHERE (p.data IS NULL OR v.datahora_estimado_partida::date = p.data)
  AND (p.origem IS NULL OR v.cod_aeroporto_origem = p.origem)
  AND (p.destino IS NULL OR v.cod_aeroporto_destino = p.destino)
  AND (p.aeroporto IS NULL OR p.aeroporto IN (v.cod_aeroporto_origem, v.cod_aeroporto_destino))
  AND (p.status IS NULL OR s.status = p.status)
ORDER BY v.datahora_estimado_partida, v.cod_voo;
```

**Critérios de aceite (com `sample_data.sql`):**

- `data = 2026-10-21` retorna 6 voos (5001 a 5006).
- `origem = SBGR` retorna 5001, 5004 e 5005.
- `aeroporto = SBBR` retorna 5002 (destino), 5003 e 5008 (origem).
- `origem = SBGR, destino = SBGL` retorna somente 5001, com `atraso_partida_min = 7`.
- `status = cancelado` retorna somente 5006.

## RF02 — Partidas e chegadas de um aeroporto

**Consulta:** `getAirportMovements`

| Ordem | Parâmetro | Tipo | Obrigatório |
|---|---|---|---|
| 1 | `cod_icao` | ICAO | sim |
| 2 | `data` | `YYYY-MM-DD` | sim |

Partida conta pela data da partida estimada; chegada, pela data da chegada estimada
(um voo noturno pode partir num dia e chegar no outro).

```sql
WITH p AS (
    SELECT UPPER(CAST(? AS VARCHAR)) AS icao,
           CAST(? AS DATE)           AS data
)
SELECT 'partida' AS tipo,
       v.cod_voo, v.datahora_estimado_partida,
       v.datahora_estimado_partida AS horario_previsto,
       v.datahora_partida          AS horario_real,
       v.cod_aeroporto_destino     AS outro_aeroporto,
       s.status                    AS status_atual
FROM voo v
JOIN p ON v.cod_aeroporto_origem = p.icao
      AND v.datahora_estimado_partida::date = p.data
LEFT JOIN vw_status_atual_voo s USING (cod_voo, datahora_estimado_partida)
UNION ALL
SELECT 'chegada',
       v.cod_voo, v.datahora_estimado_partida,
       v.datahora_estimado_chegada,
       v.datahora_chegada,
       v.cod_aeroporto_origem,
       s.status
FROM voo v
JOIN p ON v.cod_aeroporto_destino = p.icao
      AND v.datahora_estimado_chegada::date = p.data
LEFT JOIN vw_status_atual_voo s USING (cod_voo, datahora_estimado_partida)
ORDER BY horario_previsto, tipo;
```

O front-end deve consultar `listAirports` para validar o ICAO e exibir o nome do
aeroporto.

**Critérios de aceite:**

- `SBGR`, `2026-10-21`: partidas 5004 (07:30), 5001 (08:00), 5005 (09:00); nenhuma
  chegada.
- `SBGR`, `2026-10-22`: uma chegada (5007, origem SBSV).
- `SAEZ`, `2026-10-23`: uma chegada (5008, que parte em 22/10).
- ICAO inexistente retorna lista vazia (o front-end mostra "aeroporto não
  encontrado").
