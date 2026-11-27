# 04 — Aeronaves e manutenção (RF03, RF09, RF10)

Depende de `vw_status_atual_aeronave`, `vw_status_atual_voo` e da sequência de
`manutencao_aeronave` / `status_aeronave` (spec 01).

## RF03 — Verificar disponibilidade/programação de uma aeronave

**Consulta:** `getAircraftAvailability`

| Ordem | Parâmetro | Tipo | Obrigatório | Observação |
|---|---|---|---|---|
| 1 | `cod_aeronave` | inteiro | não | vazio = todas as aeronaves (visão da frota) |
| 2 | `inicio` | timestamp | sim | |
| 3 | `fim` | timestamp | sim | `fim > inicio` |

Uma aeronave está **disponível** no período se: status atual `em_operacao`, nenhuma
manutenção sobreposta ao período e nenhum voo não cancelado sobreposto.

```sql
WITH p AS (
    SELECT CAST(NULLIF(CAST(? AS VARCHAR), '') AS INTEGER) AS cod_aeronave,
           CAST(? AS TIMESTAMP) AS inicio,
           CAST(? AS TIMESTAMP) AS fim
),
voos_periodo AS (
    SELECT v.*, s.status AS status_voo
    FROM voo v
    CROSS JOIN p
    LEFT JOIN vw_status_atual_voo s USING (cod_voo, datahora_estimado_partida)
    WHERE v.datahora_estimado_partida < p.fim
      AND v.datahora_estimado_chegada > p.inicio
      AND COALESCE(s.status, '') <> 'cancelado'
),
manut_periodo AS (
    SELECT ma.*
    FROM manutencao_aeronave ma
    CROSS JOIN p
    WHERE ma.data_inicio < p.fim
      AND COALESCE(ma.data_fim, 'infinity'::timestamp) > p.inicio
)
SELECT a.cod_aeronave,
       m.fabricante || ' ' || m.modelo AS modelo,
       sa.status AS status_atual,
       (SELECT COUNT(*) FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave) AS voos_no_periodo,
       EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave) AS manutencao_no_periodo,
       (sa.status = 'em_operacao'
        AND NOT EXISTS (SELECT 1 FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave)
        AND NOT EXISTS (SELECT 1 FROM manut_periodo mp WHERE mp.cod_aeronave = a.cod_aeronave)
       ) AS disponivel,
       COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
                      'cod_voo', vp.cod_voo,
                      'datahora_estimado_partida', vp.datahora_estimado_partida,
                      'datahora_estimado_chegada', vp.datahora_estimado_chegada,
                      'origem', vp.cod_aeroporto_origem,
                      'destino', vp.cod_aeroporto_destino,
                      'status', vp.status_voo)
                  ORDER BY vp.datahora_estimado_partida)
           FROM voos_periodo vp WHERE vp.cod_aeronave = a.cod_aeronave
       ), '[]'::jsonb) AS voos
FROM aeronaves a
CROSS JOIN p
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave sa ON sa.cod_aeronave = a.cod_aeronave
WHERE p.cod_aeronave IS NULL OR a.cod_aeronave = p.cod_aeronave
ORDER BY disponivel DESC, a.cod_aeronave;
```

Fora do escopo (documentar como limitação): continuidade geográfica (a aeronave
estar no aeroporto de origem) e tempo mínimo de solo entre voos.

**Critérios de aceite** (período 21/10/2026 00:00 a 23:59):

- 1003: `disponivel = false`, `manutencao_no_periodo = true`, 1 voo (5003).
- 1005: `disponivel = false`, 1 voo (5005).
- 1007: `disponivel = true`, 0 voos.
- 1006: `disponivel = false` (status `indisponivel`); o voo 5006 cancelado não
  conta em `voos_no_periodo`.

## RF09 — Colocar/liberar aeronave em manutenção/operação

### Iniciar manutenção

**Consulta:** `startMaintenance` →
`fn_iniciar_manutencao(cod_aeronave, tipo_manutencao, descricao, data_inicio)`

- `data_inicio` padrão `LOCALTIMESTAMP`; `tipo_manutencao` obrigatório.
- Erro se a aeronave já tiver manutenção aberta (`data_fim IS NULL`) ou status atual
  `em_manutencao` ou `fora_de_servico`.
- Insere `manutencao_aeronave` (com `data_fim` e `duracao_dias` nulos) e
  `status_aeronave` com `em_manutencao` na mesma `datahora`.
- Retorna a manutenção criada e `voos_afetados` (jsonb com voos não cancelados da
  aeronave com partida ≥ `data_inicio`). Não cancela nem troca voos
  automaticamente: o operador usa RF04 ou RF08.

### Encerrar manutenção

**Consulta:** `finishMaintenance` →
`fn_encerrar_manutencao(cod_aeronave, data_fim)`

- Erro se não houver manutenção aberta ou se `data_fim < data_inicio`.
- Atualiza `data_fim` e `duracao_dias = data_fim::date - data_inicio::date + 1`.
- Insere `status_aeronave` com `em_operacao`.

### Alterar status sem manutenção

**Consulta:** `updateAircraftStatus` →
`fn_atualizar_status_aeronave(cod_aeronave, status, datahora)` para `em_operacao`,
`indisponivel` e `fora_de_servico`.

- `em_manutencao` só pode ser definido por `fn_iniciar_manutencao`.
- Voltar para `em_operacao` com manutenção aberta é erro (usar
  `fn_encerrar_manutencao`).

**Critérios de aceite:**

- Iniciar manutenção na 1003 retorna 422 (já em manutenção).
- Encerrar a manutenção da 1003 em 23/10/2026 grava `duracao_dias = 4` e o status
  atual passa a `em_operacao`.
- Iniciar manutenção na 1002 em 22/10/2026 08:00 retorna o voo 5008 em
  `voos_afetados`.

## RF10 — Histórico/planejamento de uma aeronave

**Consulta:** `getAircraftHistory`

| Ordem | Parâmetro | Tipo | Obrigatório |
|---|---|---|---|
| 1 | `cod_aeronave` | inteiro | sim |
| 2 | `inicio` | timestamp | não |
| 3 | `fim` | timestamp | não |

Linha do tempo unificada de voos, manutenções e mudanças de status:

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_aeronave,
           COALESCE(CAST(NULLIF(?, '') AS TIMESTAMP), '-infinity'::timestamp) AS inicio,
           COALESCE(CAST(NULLIF(?, '') AS TIMESTAMP), 'infinity'::timestamp)  AS fim
),
eventos AS (
    SELECT 'voo' AS tipo,
           COALESCE(v.datahora_partida, v.datahora_estimado_partida) AS inicio,
           COALESCE(v.datahora_chegada, v.datahora_estimado_chegada) AS fim,
           v.cod_voo || ' ' || v.cod_aeroporto_origem || ' → ' || v.cod_aeroporto_destino AS descricao,
           s.status AS situacao,
           v.cod_voo, v.datahora_estimado_partida
    FROM voo v
    JOIN p ON v.cod_aeronave = p.cod_aeronave
    LEFT JOIN vw_status_atual_voo s USING (cod_voo, datahora_estimado_partida)
    UNION ALL
    SELECT 'manutencao', ma.data_inicio, ma.data_fim,
           ma.tipo_manutencao || COALESCE(': ' || ma.descricao, ''),
           CASE WHEN ma.data_fim IS NULL THEN 'aberta' ELSE 'encerrada' END,
           NULL, NULL
    FROM manutencao_aeronave ma
    JOIN p ON ma.cod_aeronave = p.cod_aeronave
    UNION ALL
    SELECT 'status', sa.datahora, NULL, sa.status, sa.status, NULL, NULL
    FROM status_aeronave sa
    JOIN p ON sa.cod_aeronave = p.cod_aeronave
)
SELECT e.*, e.inicio > LOCALTIMESTAMP AS planejado
FROM eventos e CROSS JOIN p
WHERE e.inicio BETWEEN p.inicio AND p.fim
ORDER BY e.inicio;
```

O front-end separa em duas listas: "Planejamento" (`planejado = true`) e
"Histórico".

**Critérios de aceite:**

- 1001 retorna os voos 5001 e 5009 e o status `em_operacao` de 21/10 06:00.
- 1002 retorna os voos 5002 e 5008, a manutenção de 10/09 a 12/09 e um status.
- Um código inexistente retorna lista vazia.
