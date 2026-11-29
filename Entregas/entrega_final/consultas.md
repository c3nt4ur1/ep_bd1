# Consultas SQL do sistema

## Sumário

**Voos**
1. [searchFlights: busca de voos (RF01)](#1-searchflights-busca-de-voos-rf01)
2. [getFlight: dados de um voo](#2-getflight-dados-de-um-voo)
3. [getFlightStatusHistory: histórico de status do voo](#3-getflightstatushistory-histórico-de-status-do-voo)
4. [getFlightOccupancy: ocupação de um voo (RF07)](#4-getflightoccupancy-ocupação-de-um-voo-rf07)
5. [getFlightPassengers: passageiros de um voo (RF07/RF11)](#5-getflightpassengers-passageiros-de-um-voo-rf07rf11)
6. [getFlightSeatMap: mapa de assentos (RF07)](#6-getflightseatmap-mapa-de-assentos-rf07)
7. [findAvailableAircraft: aeronaves aptas para um voo (RF04)](#7-findavailableaircraft-aeronaves-aptas-para-um-voo-rf04)

**Aeroportos**

8. [listAirports: lista de aeroportos](#8-listairports-lista-de-aeroportos)
9. [getAirportMovements: partidas e chegadas de um aeroporto (RF02)](#9-getairportmovements-partidas-e-chegadas-de-um-aeroporto-rf02)

**Aeronaves e manutenção**

10. [listAircraft: lista da frota](#10-listaircraft-lista-da-frota)
11. [listAircraftModels: modelos de aeronave](#11-listaircraftmodels-modelos-de-aeronave)
12. [getAircraft: dados de uma aeronave](#12-getaircraft-dados-de-uma-aeronave)
13. [getAircraftAvailability: disponibilidade de aeronaves (RF03)](#13-getaircraftavailability-disponibilidade-de-aeronaves-rf03)
14. [getAircraftHistory: linha do tempo da aeronave (RF10)](#14-getaircrafthistory-linha-do-tempo-da-aeronave-rf10)
15. [listMaintenanceTypes: tipos de manutenção](#15-listmaintenancetypes-tipos-de-manutenção)

**Passageiros e bagagens**

16. [findPassenger: busca de passageiros (RF12)](#16-findpassenger-busca-de-passageiros-rf12)
17. [getPassengerInfo: perfil e histórico do passageiro (RF12)](#17-getpassengerinfo-perfil-e-histórico-do-passageiro-rf12)
18. [getBaggageReceipt: comprovante de bagagem (RF14)](#18-getbaggagereceipt-comprovante-de-bagagem-rf14)

**Painel (visão geral)**

19. [getDashboardSummary: indicadores do dia](#19-getdashboardsummary-indicadores-do-dia)
20. [getHourlyMovements: movimentos por hora](#20-gethourlymovements-movimentos-por-hora)
21. [getRecentActivity: atividade recente](#21-getrecentactivity-atividade-recente)

**Relatórios**

22. [getOccupancyReport: ocupação por rota e/ou modelo (RF15)](#22-getoccupancyreport-ocupação-por-rota-eou-modelo-rf15)
23. [getDelayRanking: ranking de aeroportos por atrasos e cancelamentos (RF16)](#23-getdelayranking-ranking-de-aeroportos-por-atrasos-e-cancelamentos-rf16)
24. [getMaintenanceAverageByModel: média de dias de manutenção por modelo (RF17)](#24-getmaintenanceaveragebymodel-média-de-dias-de-manutenção-por-modelo-rf17)
25. [getAircraftAboveMaintenanceAverage: aeronaves acima da média de manutenção (RF18)](#25-getaircraftabovemaintenanceaverage-aeronaves-acima-da-média-de-manutenção-rf18)

---

## Voos

### 1. searchFlights: busca de voos (RF01)

**Arquivo:** `searchFlights.sql`

**Enunciado:** busca voos por data, rota (origem e destino), aeroporto (origem ou destino) e/ou
status atual. Os filtros vazios são ignorados. Para cada voo, mostra horários previstos e reais,
cidades, aeronave, status atual e o atraso na partida em minutos.

**Parâmetros:** data, origem (ICAO), destino (ICAO), aeroporto (ICAO), status.

```sql
WITH p AS (
    SELECT CAST(NULLIF(CAST(? AS VARCHAR), '') AS DATE) AS data,
           UPPER(NULLIF(CAST(? AS VARCHAR), ''))        AS origem,
           UPPER(NULLIF(CAST(? AS VARCHAR), ''))        AS destino,
           UPPER(NULLIF(CAST(? AS VARCHAR), ''))        AS aeroporto,
           NULLIF(CAST(? AS VARCHAR), '')               AS status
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

### 2. getFlight: dados de um voo

**Arquivo:** `getFlight.sql`

**Enunciado:** traz todos os dados de um voo, identificado pela chave `(cod_voo,
datahora_estimado_partida)`: horários previstos e reais (embarque, partida, chegada), aeroportos de
origem e destino com nome e cidade, aeronave e modelo, status atual, atraso na partida em minutos e
distância da rota em km.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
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
```

### 3. getFlightStatusHistory: histórico de status do voo

**Arquivo:** `getFlightStatusHistory.sql`

**Enunciado:** lista todos os registros de status de um voo em ordem cronológica.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT sv.cod_status_voo, sv.status, sv.datahora, sv.descricao
FROM status_voo sv
JOIN p ON sv.cod_voo = p.cod_voo AND sv.datahora_estimado_partida = p.partida
ORDER BY sv.datahora, sv.cod_status_voo;
```

### 4. getFlightOccupancy: ocupação de um voo (RF07)

**Arquivo:** `getFlightOccupancy.sql`

**Enunciado:** mede a ocupação de um voo: assentos ocupados, quantos fizeram check-in, quantos
embarcaram, quantos foram *no-show*, assentos livres e taxa de ocupação (%). Passageiros *no-show*
contam como ocupados, porque o assento foi vendido. Reservas canceladas não contam.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT v.cod_voo, v.datahora_estimado_partida,
       m.fabricante || ' ' || m.modelo AS modelo_aeronave,
       m.qtd_assentos,
       COUNT(*) FILTER (WHERE pv.status <> 'cancelado')                      AS assentos_ocupados,
       COUNT(*) FILTER (WHERE pv.status IN ('realizou_checkin', 'embarcou')) AS com_checkin,
       COUNT(*) FILTER (WHERE pv.status = 'embarcou')                        AS embarcados,
       COUNT(*) FILTER (WHERE pv.status = 'no_show')                         AS no_show,
       m.qtd_assentos - COUNT(*) FILTER (WHERE pv.status <> 'cancelado')     AS assentos_livres,
       ROUND(100.0 * COUNT(*) FILTER (WHERE pv.status <> 'cancelado') / m.qtd_assentos, 1)
           AS taxa_ocupacao_pct
FROM voo v
JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN passageiro_voo pv
       ON pv.cod_voo = v.cod_voo
      AND pv.datahora_estimado_partida = v.datahora_estimado_partida
GROUP BY v.cod_voo, v.datahora_estimado_partida, m.fabricante, m.modelo, m.qtd_assentos;
```

### 5. getFlightPassengers: passageiros de um voo (RF07/RF11)

**Arquivo:** `getFlightPassengers.sql`

**Enunciado:** lista os passageiros de um voo com assento, status da reserva, horário do check-in,
quantidade de bagagens e peso total despachado.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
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
```

### 6. getFlightSeatMap: mapa de assentos (RF07)

**Arquivo:** `getFlightSeatMap.sql`

**Enunciado:** monta o mapa de assentos do voo. Gera todos os assentos do modelo da aeronave com
`fn_layout_assentos` e indica, para cada um, se está ocupado e por qual passageiro (reservas
canceladas não ocupam assento).

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
),
alvo AS (
    SELECT v.cod_voo, v.datahora_estimado_partida, m.qtd_assentos
    FROM voo v
    JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
    JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
)
SELECT l.assento, l.fileira, l.letra,
       pv.cod_passageiro, ps.nome, pv.status,
       pv.cod_passageiro IS NOT NULL AS ocupado
FROM alvo
CROSS JOIN LATERAL fn_layout_assentos(alvo.qtd_assentos) l
LEFT JOIN passageiro_voo pv
       ON pv.cod_voo = alvo.cod_voo
      AND pv.datahora_estimado_partida = alvo.datahora_estimado_partida
      AND pv.assento = l.assento
      AND pv.status <> 'cancelado'
LEFT JOIN passageiros ps ON ps.cod_passageiro = pv.cod_passageiro
ORDER BY l.fileira, l.letra;
```

### 7. findAvailableAircraft: aeronaves aptas para um voo (RF04)

**Arquivo:** `findAvailableAircraft.sql`

**Enunciado:** lista todas as aeronaves da frota como candidatas a assumir um voo e diz se cada uma
está apta. Quando não está, informa o motivo. Usa as mesmas regras da troca de aeronave:

- o voo precisa estar programado ou atrasado;
- a aeronave precisa estar em operação;
- não pode ter outro voo (não cancelado) com horário sobreposto;
- precisa ter assentos para todos os passageiros ativos;
- precisa ter autonomia para a distância da rota.

**Parâmetros:** código do voo, data/hora prevista de partida.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
),
alvo AS (
    SELECT v.cod_voo,
           v.datahora_estimado_partida,
           v.datahora_estimado_chegada,
           v.cod_aeronave,
           COALESCE(s.status, 'programado') AS status_voo,
           fn_distancia_km(v.cod_aeroporto_origem, v.cod_aeroporto_destino) AS distancia_km,
           (SELECT COUNT(*)
              FROM passageiro_voo pv
             WHERE pv.cod_voo = v.cod_voo
               AND pv.datahora_estimado_partida = v.datahora_estimado_partida
               AND pv.status <> 'cancelado') AS passageiros_ativos
    FROM voo v
    JOIN p ON v.cod_voo = p.cod_voo AND v.datahora_estimado_partida = p.partida
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
),
candidatas AS (
    SELECT a.cod_aeronave,
           m.fabricante || ' ' || m.modelo AS modelo,
           m.qtd_assentos,
           m.autonomia_km,
           sa.status AS status_atual,
           alvo.status_voo,
           alvo.distancia_km,
           alvo.passageiros_ativos,
           a.cod_aeronave = alvo.cod_aeronave AS atual,
           conflito.cod_voo                   AS voo_conflitante,
           conflito.datahora_estimado_partida AS partida_conflitante,
           conflito.datahora_estimado_chegada AS chegada_conflitante
    FROM aeronaves a
    CROSS JOIN alvo
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    LEFT JOIN vw_status_atual_aeronave sa ON sa.cod_aeronave = a.cod_aeronave
    LEFT JOIN LATERAL (
        SELECT o.cod_voo, o.datahora_estimado_partida, o.datahora_estimado_chegada
        FROM voo o
        LEFT JOIN vw_status_atual_voo os
               ON os.cod_voo = o.cod_voo
              AND os.datahora_estimado_partida = o.datahora_estimado_partida
        WHERE o.cod_aeronave = a.cod_aeronave
          AND NOT (o.cod_voo = alvo.cod_voo AND o.datahora_estimado_partida = alvo.datahora_estimado_partida)
          AND COALESCE(os.status, '') <> 'cancelado'
          AND o.datahora_estimado_partida < alvo.datahora_estimado_chegada
          AND o.datahora_estimado_chegada > alvo.datahora_estimado_partida
        ORDER BY o.datahora_estimado_partida
        LIMIT 1
    ) conflito ON true
),
avaliadas AS (
    SELECT c.*,
           CASE
               WHEN c.status_voo NOT IN ('programado', 'atrasado')
                   THEN 'Voo ' || fn_rotulo_status(c.status_voo) || ': troca não permitida'
               WHEN c.atual
                   THEN 'Aeronave atual do voo'
               WHEN COALESCE(c.status_atual, '') <> 'em_operacao'
                   THEN 'Aeronave ' || fn_rotulo_status(c.status_atual)
               WHEN c.voo_conflitante IS NOT NULL
                   THEN 'Conflito com o voo ' || c.voo_conflitante || ' ('
                        || to_char(c.partida_conflitante, 'DD/MM HH24:MI') || ' a '
                        || to_char(c.chegada_conflitante, 'DD/MM HH24:MI') || ')'
               WHEN c.passageiros_ativos > c.qtd_assentos
                   THEN 'Capacidade insuficiente (' || c.qtd_assentos || ' assentos para '
                        || c.passageiros_ativos || ' passageiros)'
               WHEN c.distancia_km > c.autonomia_km
                   THEN 'Autonomia insuficiente (' || c.autonomia_km || ' km para uma rota de '
                        || c.distancia_km || ' km)'
           END AS motivo
    FROM candidatas c
)
SELECT av.cod_aeronave,
       av.modelo,
       av.qtd_assentos,
       av.autonomia_km,
       av.status_atual,
       av.distancia_km,
       av.passageiros_ativos,
       av.atual,
       av.voo_conflitante,
       av.motivo IS NULL AS apta,
       av.motivo
FROM avaliadas av
ORDER BY apta DESC, av.atual, av.cod_aeronave;
```

---

## Aeroportos

### 8. listAirports: lista de aeroportos

**Arquivo:** `listAirports.sql`

**Enunciado:** lista todos os aeroportos cadastrados (código ICAO, nome, cidade e país). É usada
nos seletores de aeroporto da interface.

**Parâmetros:** nenhum.

```sql
SELECT cod_icao, nome, cidade, pais
FROM aeroportos
ORDER BY cod_icao;
```

### 9. getAirportMovements: partidas e chegadas de um aeroporto (RF02)

**Arquivo:** `getAirportMovements.sql`

**Enunciado:** lista as partidas e chegadas de um aeroporto em uma data, com horário previsto,
horário real, o outro aeroporto da rota (e sua cidade), a aeronave e o status atual. A partida conta
pela data prevista de partida e a chegada pela data prevista de chegada, porque um voo noturno pode
partir num dia e chegar no outro.

**Parâmetros:** código ICAO do aeroporto, data.

```sql
WITH p AS (
    SELECT UPPER(CAST(? AS VARCHAR)) AS icao,
           CAST(? AS DATE)           AS data
)
SELECT 'partida' AS tipo,
       v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_partida AS horario_previsto,
       v.datahora_partida          AS horario_real,
       v.cod_aeroporto_destino     AS outro_aeroporto,
       outro.cidade                AS cidade_outro_aeroporto,
       v.cod_aeronave,
       s.status                    AS status_atual
FROM voo v
JOIN p ON v.cod_aeroporto_origem = p.icao
      AND v.datahora_estimado_partida::date = p.data
JOIN aeroportos outro ON outro.cod_icao = v.cod_aeroporto_destino
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida
UNION ALL
SELECT 'chegada',
       v.cod_voo,
       v.datahora_estimado_partida,
       v.datahora_estimado_chegada,
       v.datahora_chegada,
       v.cod_aeroporto_origem,
       outro.cidade,
       v.cod_aeronave,
       s.status
FROM voo v
JOIN p ON v.cod_aeroporto_destino = p.icao
      AND v.datahora_estimado_chegada::date = p.data
JOIN aeroportos outro ON outro.cod_icao = v.cod_aeroporto_origem
LEFT JOIN vw_status_atual_voo s
       ON s.cod_voo = v.cod_voo
      AND s.datahora_estimado_partida = v.datahora_estimado_partida
ORDER BY horario_previsto, tipo;
```

---

## Aeronaves e manutenção

### 10. listAircraft: lista da frota

**Arquivo:** `listAircraft.sql`

**Enunciado:** lista todas as aeronaves da frota com modelo, fabricante, quantidade de assentos,
ano de fabricação e status atual.

**Parâmetros:** nenhum.

```sql
SELECT a.cod_aeronave,
       m.modelo,
       m.fabricante,
       m.qtd_assentos,
       s.status AS status_atual,
       a.cod_modelo_aeronave,
       a.ano_fabricacao
FROM aeronaves a
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave s ON s.cod_aeronave = a.cod_aeronave
ORDER BY a.cod_aeronave;
```

### 11. listAircraftModels: modelos de aeronave

**Arquivo:** `listAircraftModels.sql`

**Enunciado:** lista os modelos de aeronave com fabricante, assentos, capacidade de carga e
autonomia.

**Parâmetros:** nenhum.

```sql
SELECT cod_modelo_aeronave, fabricante, modelo, qtd_assentos, capacidade_carga, autonomia_km
FROM modelo_aeronave
ORDER BY cod_modelo_aeronave;
```

### 12. getAircraft: dados de uma aeronave

**Arquivo:** `getAircraft.sql`

**Enunciado:** traz os dados de uma aeronave: dados do modelo, status atual (com o horário em que
começou) e a manutenção em aberto, se houver.

**Parâmetros:** código da aeronave.

```sql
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
```

### 13. getAircraftAvailability: disponibilidade de aeronaves (RF03)

**Arquivo:** `getAircraftAvailability.sql`

**Enunciado:** verifica se uma aeronave (ou toda a frota, quando o código vem vazio) está
disponível em um período. Uma aeronave está disponível quando:

- seu status atual é "em operação";
- não tem manutenção sobreposta ao período;
- não tem voo não cancelado sobreposto ao período.

Para cada aeronave, também devolve a quantidade de voos no período e a lista desses voos em JSON.
A consulta não considera a posição geográfica da aeronave nem o tempo mínimo em solo entre voos.

**Parâmetros:** código da aeronave (opcional), início do período, fim do período.

```sql
WITH p AS (
    SELECT CAST(NULLIF(CAST(? AS VARCHAR), '') AS INTEGER) AS cod_aeronave,
           CAST(? AS TIMESTAMP) AS inicio,
           CAST(? AS TIMESTAMP) AS fim
),
voos_periodo AS (
    SELECT v.cod_voo, v.cod_aeronave,
           v.datahora_estimado_partida, v.datahora_estimado_chegada,
           v.cod_aeroporto_origem, v.cod_aeroporto_destino,
           s.status AS status_voo
    FROM voo v
    CROSS JOIN p
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE v.datahora_estimado_partida < p.fim
      AND v.datahora_estimado_chegada > p.inicio
      AND COALESCE(s.status, '') <> 'cancelado'
),
manut_periodo AS (
    SELECT ma.cod_aeronave
    FROM manutencao_aeronave ma
    CROSS JOIN p
    WHERE ma.data_inicio < p.fim
      AND COALESCE(ma.data_fim, 'infinity'::timestamp) > p.inicio
)
SELECT a.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo,
       m.qtd_assentos,
       sa.status AS status_atual,
       (SELECT COUNT(*) FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave) AS voos_no_periodo,
       EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave) AS manutencao_no_periodo,
       COALESCE(sa.status = 'em_operacao', false)
       AND NOT EXISTS (SELECT 1 FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave)
       AND NOT EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave)
           AS disponivel,
       COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'cod_voo', vp.cod_voo,
                      'datahora_estimado_partida', vp.datahora_estimado_partida,
                      'datahora_estimado_chegada', vp.datahora_estimado_chegada,
                      'origem', vp.cod_aeroporto_origem,
                      'destino', vp.cod_aeroporto_destino,
                      'status', vp.status_voo)
                  ORDER BY vp.datahora_estimado_partida)
           FROM voos_periodo vp
           WHERE vp.cod_aeronave = a.cod_aeronave
       ), '[]'::jsonb) AS voos
FROM aeronaves a
CROSS JOIN p
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave sa ON sa.cod_aeronave = a.cod_aeronave
WHERE p.cod_aeronave IS NULL OR a.cod_aeronave = p.cod_aeronave
ORDER BY disponivel DESC, a.cod_aeronave;
```

### 14. getAircraftHistory: linha do tempo da aeronave (RF10)

**Arquivo:** `getAircraftHistory.sql`

**Enunciado:** monta a linha do tempo de uma aeronave juntando, com `UNION ALL`, três tipos de
evento: voos, manutenções e mudanças de status. O período é opcional. A coluna `planejado` marca os
eventos que ainda vão acontecer.

**Parâmetros:** código da aeronave, início do período (opcional), fim do período (opcional).

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_aeronave,
           COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP), '-infinity'::timestamp) AS inicio,
           COALESCE(CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP), 'infinity'::timestamp)  AS fim
),
eventos AS (
    SELECT 'voo' AS tipo,
           COALESCE(v.datahora_partida, v.datahora_estimado_partida) AS inicio,
           COALESCE(v.datahora_chegada, v.datahora_estimado_chegada) AS fim,
           v.cod_voo || ' ' || v.cod_aeroporto_origem || ' → ' || v.cod_aeroporto_destino AS descricao,
           s.status AS situacao,
           v.cod_voo,
           v.datahora_estimado_partida
    FROM voo v
    JOIN p ON v.cod_aeronave = p.cod_aeronave
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    UNION ALL
    SELECT 'manutencao',
           ma.data_inicio,
           ma.data_fim,
           ma.tipo_manutencao || COALESCE(': ' || ma.descricao, ''),
           CASE WHEN ma.data_fim IS NULL THEN 'aberta' ELSE 'encerrada' END,
           NULL,
           NULL
    FROM manutencao_aeronave ma
    JOIN p ON ma.cod_aeronave = p.cod_aeronave
    UNION ALL
    SELECT 'status', sa.datahora, NULL, sa.status, sa.status, NULL, NULL
    FROM status_aeronave sa
    JOIN p ON sa.cod_aeronave = p.cod_aeronave
)
SELECT e.*, e.inicio > LOCALTIMESTAMP AS planejado
FROM eventos e
CROSS JOIN p
WHERE e.inicio BETWEEN p.inicio AND p.fim
ORDER BY e.inicio, e.tipo;
```

### 15. listMaintenanceTypes: tipos de manutenção

**Arquivo:** `listMaintenanceTypes.sql`

**Enunciado:** lista os tipos de manutenção já registrados, sem repetição. A interface usa a lista
como sugestão nos filtros e formulários.

**Parâmetros:** nenhum.

```sql
SELECT DISTINCT tipo_manutencao
FROM manutencao_aeronave
ORDER BY tipo_manutencao;
```

---

## Passageiros e bagagens

### 16. findPassenger: busca de passageiros (RF12)

**Arquivo:** `findPassenger.sql`

**Enunciado:** busca passageiros por código, parte do nome (sem diferenciar maiúsculas) ou CPF (com
ou sem máscara: só os dígitos são comparados). Campos vazios são ignorados e basta um dos campos
casar. Devolve no máximo 50 resultados.

**Parâmetros:** código, nome, CPF.

```sql
WITH p AS (
    SELECT NULLIF(TRIM(CAST(? AS VARCHAR)), '')                       AS codigo,
           NULLIF(TRIM(CAST(? AS VARCHAR)), '')                       AS nome,
           NULLIF(regexp_replace(CAST(? AS VARCHAR), '\D', '', 'g'), '') AS cpf
)
SELECT ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade, ps.data_nascimento
FROM passageiros ps
CROSS JOIN p
WHERE CAST(ps.cod_passageiro AS TEXT) = p.codigo
   OR ps.nome ILIKE '%' || p.nome || '%'
   OR ps.cpf = p.cpf
ORDER BY ps.nome
LIMIT 50;
```

### 17. getPassengerInfo: perfil e histórico do passageiro (RF12)

**Arquivo:** `getPassengerInfo.sql`

**Enunciado:** traz o perfil de um passageiro e o histórico de voos dele em JSON. Para cada voo,
mostra rota, horários, assento, status da reserva, horário do check-in, status atual do voo e as
bagagens do passageiro naquele voo.

**Parâmetros:** código do passageiro.

```sql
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
```

### 18. getBaggageReceipt: comprovante de bagagem (RF14)

**Arquivo:** `getBaggageReceipt.sql`, que chama a função `fn_comprovante_bagagem`
(`queries/operations.sql`).

**Enunciado:** busca o comprovante de uma bagagem pela etiqueta, para reimpressão. Mostra
passageiro (com CPF mascarado), voo, rota, assento, peso, status da bagagem, horário do registro e
total de bagagens do passageiro naquele voo. A função só lê dados (`STABLE`).

**Parâmetros:** etiqueta da bagagem.

```sql
SELECT * FROM fn_comprovante_bagagem(CAST(? AS VARCHAR));
```

Corpo da função:

```sql
CREATE FUNCTION fn_comprovante_bagagem(p_etiqueta VARCHAR)
RETURNS TABLE (
    etiqueta                  VARCHAR,
    cod_passageiro            INTEGER,
    nome                      VARCHAR,
    cpf_mascarado             VARCHAR,
    cod_voo                   INTEGER,
    datahora_estimado_partida TIMESTAMP,
    origem                    VARCHAR,
    destino                   VARCHAR,
    assento                   VARCHAR,
    peso                      NUMERIC,
    status                    VARCHAR,
    datahora_registro         TIMESTAMP,
    total_bagagens            INTEGER
)
LANGUAGE sql STABLE AS $$
    SELECT b.etiqueta::varchar,
           ps.cod_passageiro,
           ps.nome::varchar,
           ('***.***.***-' || right(ps.cpf, 2))::varchar,
           v.cod_voo,
           v.datahora_estimado_partida,
           v.cod_aeroporto_origem::varchar,
           v.cod_aeroporto_destino::varchar,
           pv.assento::varchar,
           b.peso::numeric,
           b.status::varchar,
           b.datahora_registro,
           (SELECT COUNT(*)
            FROM bagagem b2
            WHERE b2.cod_passageiro = b.cod_passageiro
              AND b2.cod_voo = b.cod_voo
              AND b2.datahora_estimado_partida = b.datahora_estimado_partida)::integer
    FROM bagagem b
    JOIN passageiros ps ON ps.cod_passageiro = b.cod_passageiro
    JOIN voo v
      ON v.cod_voo = b.cod_voo
     AND v.datahora_estimado_partida = b.datahora_estimado_partida
    LEFT JOIN passageiro_voo pv
           ON pv.cod_passageiro = b.cod_passageiro
          AND pv.cod_voo = b.cod_voo
          AND pv.datahora_estimado_partida = b.datahora_estimado_partida
    WHERE b.etiqueta = UPPER(TRIM(p_etiqueta))
$$;
```

---

## Painel (visão geral)

### 19. getDashboardSummary: indicadores do dia

**Arquivo:** `getDashboardSummary.sql`

**Enunciado:** calcula, em uma única linha, os indicadores do painel para uma data:

- total de voos do dia e quantidade por status;
- voos atrasados: status atual "atrasado" ou partida real mais de 15 minutos depois da prevista;
- voos cancelados;
- total de aeronaves e quantidade por status;
- quantidade de passageiros distintos com reserva não cancelada nos voos do dia.

**Parâmetros:** data.

```sql
WITH p AS (
    SELECT CAST(? AS DATE) AS data
),
voos_dia AS (
    SELECT v.cod_voo, v.datahora_estimado_partida, v.datahora_partida, s.status
    FROM voo v
    CROSS JOIN p
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE v.datahora_estimado_partida::date = p.data
),
frota AS (
    SELECT a.cod_aeronave, s.status
    FROM aeronaves a
    LEFT JOIN vw_status_atual_aeronave s ON s.cod_aeronave = a.cod_aeronave
)
SELECT
    (SELECT COUNT(*) FROM voos_dia) AS voos_dia,
    (SELECT COALESCE(jsonb_object_agg(x.status, x.qtd), '{}'::jsonb)
       FROM (SELECT COALESCE(status, 'sem_status') AS status, COUNT(*) AS qtd
               FROM voos_dia
              GROUP BY 1) x) AS voos_por_status,
    -- Atrasado: status atual "atrasado" ou partida real mais de 15 min após a prevista.
    (SELECT COUNT(*)
       FROM voos_dia
      WHERE status = 'atrasado'
         OR datahora_partida > datahora_estimado_partida + INTERVAL '15 minutes') AS voos_atrasados,
    (SELECT COUNT(*) FROM voos_dia WHERE status = 'cancelado') AS voos_cancelados,
    (SELECT COUNT(*) FROM frota) AS total_aeronaves,
    (SELECT COALESCE(jsonb_object_agg(x.status, x.qtd), '{}'::jsonb)
       FROM (SELECT COALESCE(status, 'sem_status') AS status, COUNT(*) AS qtd
               FROM frota
              GROUP BY 1) x) AS aeronaves_por_status,
    (SELECT COUNT(DISTINCT pv.cod_passageiro)
       FROM passageiro_voo pv
       JOIN voos_dia vd
         ON vd.cod_voo = pv.cod_voo
        AND vd.datahora_estimado_partida = pv.datahora_estimado_partida
      WHERE pv.status <> 'cancelado') AS passageiros_dia;
```

### 20. getHourlyMovements: movimentos por hora

**Arquivo:** `getHourlyMovements.sql`

**Enunciado:** conta, para cada hora do dia (0 a 23), quantas partidas e quantas chegadas estão
previstas na data informada. Voos cancelados ficam de fora. Alimenta o gráfico de barras do painel.

**Parâmetros:** data.

```sql
WITH p AS (
    SELECT CAST(? AS DATE) AS data
),
voos_ativos AS (
    SELECT v.datahora_estimado_partida, v.datahora_estimado_chegada
    FROM voo v
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
    WHERE COALESCE(s.status, '') <> 'cancelado'
)
SELECT h.hora,
       (SELECT COUNT(*)
          FROM voos_ativos va CROSS JOIN p
         WHERE va.datahora_estimado_partida::date = p.data
           AND EXTRACT(HOUR FROM va.datahora_estimado_partida) = h.hora) AS partidas,
       (SELECT COUNT(*)
          FROM voos_ativos va CROSS JOIN p
         WHERE va.datahora_estimado_chegada::date = p.data
           AND EXTRACT(HOUR FROM va.datahora_estimado_chegada) = h.hora) AS chegadas
FROM generate_series(0, 23) AS h(hora)
ORDER BY h.hora;
```

### 21. getRecentActivity: atividade recente

**Arquivo:** `getRecentActivity.sql`

**Enunciado:** lista os registros de status mais recentes de voos e de aeronaves juntos, do mais
novo para o mais antigo, até o limite informado.

**Parâmetros:** quantidade máxima de registros.

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS limite
)
SELECT e.*
FROM (
    SELECT 'voo' AS tipo,
           sv.datahora,
           sv.status,
           sv.descricao,
           sv.cod_voo,
           sv.datahora_estimado_partida,
           NULL::integer AS cod_aeronave,
           v.cod_aeroporto_origem || ' → ' || v.cod_aeroporto_destino AS detalhe
    FROM status_voo sv
    JOIN voo v
      ON v.cod_voo = sv.cod_voo
     AND v.datahora_estimado_partida = sv.datahora_estimado_partida
    UNION ALL
    SELECT 'aeronave',
           sa.datahora,
           sa.status,
           NULL,
           NULL,
           NULL,
           sa.cod_aeronave,
           m.fabricante || ' ' || m.modelo
    FROM status_aeronave sa
    JOIN aeronaves a ON a.cod_aeronave = sa.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
) e
ORDER BY e.datahora DESC, e.tipo
LIMIT (SELECT limite FROM p);
```

---

## Relatórios

### 22. getOccupancyReport: ocupação por rota e/ou modelo (RF15)

**Arquivo:** `getOccupancyReport.sql`

**Enunciado:** mede a taxa de ocupação dos voos em um intervalo de datas (inclusivo), agrupada por
rota, por modelo de aeronave ou por rota e modelo. Para cada grupo, mostra a quantidade de voos,
assentos ocupados, assentos ofertados e taxa de ocupação (%). Voos cancelados ficam de fora e só
reservas não canceladas contam como ocupadas.

**Parâmetros:** data inicial, data final, agrupamento (`rota`, `modelo` ou `rota_modelo`).

```sql
WITH p AS (
    SELECT CAST(? AS DATE)    AS inicio,
           CAST(? AS DATE)    AS fim,
           CAST(? AS VARCHAR) AS agrupamento
),
ocupacao_voo AS (
    SELECT v.cod_voo,
           v.datahora_estimado_partida,
           v.cod_aeroporto_origem,
           v.cod_aeroporto_destino,
           m.fabricante || ' ' || m.modelo AS modelo,
           m.qtd_assentos,
           COUNT(pv.cod_passageiro) FILTER (WHERE pv.status <> 'cancelado') AS ocupados
    FROM voo v
    JOIN p ON v.datahora_estimado_partida >= p.inicio
          AND v.datahora_estimado_partida < p.fim + 1
    JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
    JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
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

### 23. getDelayRanking: ranking de aeroportos por atrasos e cancelamentos (RF16)

**Arquivo:** `getDelayRanking.sql`

**Enunciado:** gera o ranking dos X aeroportos de origem com mais voos atrasados mais de Y minutos
e/ou cancelados, em um intervalo de datas (inclusivo). O critério escolhe o que conta como
ocorrência: só atrasados, só cancelados, ou ambos. Regras:

- um voo que ainda não decolou e está com status "atrasado" usa o horário atual como partida para
  calcular o atraso;
- voos cancelados não contam como atrasados;
- empates na última posição entram no resultado (`RANK()`).

**Parâmetros:** data inicial, data final, atraso mínimo em minutos (Y), critério (`atrasados`,
`cancelados` ou ambos), limite de posições (X).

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
    LEFT JOIN vw_status_atual_voo s
           ON s.cod_voo = v.cod_voo
          AND s.datahora_estimado_partida = v.datahora_estimado_partida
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

### 24. getMaintenanceAverageByModel: média de dias de manutenção por modelo (RF17)

**Arquivo:** `getMaintenanceAverageByModel.sql`

**Enunciado:** calcula a média de dias de manutenção por tipo (modelo) de aeronave, com quantidade
de manutenções, mínimo e máximo de dias. Regras:

- só manutenções encerradas entram no cálculo;
- a duração é em dias de calendário, com contagem inclusiva;
- o tipo de manutenção é um filtro opcional;
- modelos sem nenhuma manutenção encerrada aparecem com média nula.

**Parâmetros:** tipo de manutenção (opcional).

```sql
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
```

### 25. getAircraftAboveMaintenanceAverage: aeronaves acima da média de manutenção (RF18)

**Arquivo:** `getAircraftAboveMaintenanceAverage.sql`

**Enunciado:** lista as aeronaves cujo total de dias em manutenção no último ano passa da média da
frota, e mostra quantos dias cada uma está acima da média. Regras:

- a janela é de um ano até a data de referência (vazia = hoje);
- os dias de cada manutenção são recortados à janela, com contagem inclusiva;
- manutenções ainda abertas contam até a data de referência;
- a média considera todas as aeronaves, inclusive as que tiveram 0 dias.

**Parâmetros:** data de referência (opcional).

```sql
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
```
