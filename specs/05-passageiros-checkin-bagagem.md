# 05 — Passageiros, check-in e bagagem (RF07, RF11, RF12, RF13, RF14)

## Layout de assentos (base de RF07 e RF13)

O esquema só tem `modelo_aeronave.qtd_assentos`. Padrão adotado (decisão 4 do
README): 6 assentos por fileira, letras A–F, fileira com 2 dígitos. Um modelo com
146 assentos vai de `01A` a `25B`. Os assentos dos dados de exemplo (`03A`, `14D`,
`23B`) seguem esse formato.

Função auxiliar em `queries/operations.sql`:

```sql
CREATE OR REPLACE FUNCTION fn_layout_assentos(p_qtd INTEGER)
RETURNS TABLE (assento VARCHAR, fileira INTEGER, letra CHAR(1))
LANGUAGE sql IMMUTABLE AS $$
    SELECT (lpad(((n - 1) / 6 + 1)::text, 2, '0') || substr('ABCDEF', ((n - 1) % 6) + 1, 1))::varchar,
           (n - 1) / 6 + 1,
           substr('ABCDEF', ((n - 1) % 6) + 1, 1)::char(1)
    FROM generate_series(1, p_qtd) AS n
$$;
```

Um assento está **ocupado** quando existe `passageiro_voo` com esse assento e
`status <> 'cancelado'` (garantido pelo índice único da spec 01, seção 1.5).

## RF07 / RF11 — Passageiros, assentos e ocupação de um voo

Os dois requisitos se sobrepõem e são atendidos por três consultas, todas com
parâmetros `(cod_voo, datahora_estimado_partida)`.

### `getFlightPassengers`

```sql
WITH p AS (
    SELECT CAST(? AS INTEGER) AS cod_voo, CAST(? AS TIMESTAMP) AS partida
)
SELECT ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade,
       pv.assento, pv.status, pv.datahora_checkin,
       COUNT(b.etiqueta)          AS qtd_bagagens,
       COALESCE(SUM(b.peso), 0)   AS peso_bagagens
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

### `getFlightOccupancy`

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

Passageiros `no_show` contam como ocupados (o assento foi vendido).

### `getFlightSeatMap`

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

**Critérios de aceite** (voo 5005, aeronave 1005, Boeing 787-9 com 296 assentos):

- `getFlightPassengers` retorna 4 passageiros (2005, 2006, 2007, 2008), sendo 2008
  `cancelado`; 2005 tem 1 bagagem de 22,10 kg.
- `getFlightOccupancy`: `assentos_ocupados = 3`, `assentos_livres = 293`,
  `taxa_ocupacao_pct = 1.0`.
- `getFlightSeatMap` retorna 296 linhas; `22C`, `22D` e `23A` ocupados; `23B` livre
  (passageiro cancelado).

## RF12 — Histórico de voos de um passageiro (correções)

Já existe (`findPassenger` + `getPassengerInfo` + tela Passageiros), mas com
problemas:

1. **Busca só por código retorna todos os passageiros.** O front-end envia
   `` `%${name}%` `` mesmo com nome vazio; `NULLIF('%%', '')` não anula e
   `ILIKE '%%'` casa com tudo. Correção no SQL (o front-end passa a enviar o texto
   puro) e inclusão de busca por CPF:

   ```sql
   WITH p AS (
       SELECT NULLIF(?, '') AS codigo,
              NULLIF(?, '') AS nome,
              NULLIF(regexp_replace(?, '\D', '', 'g'), '') AS cpf
   )
   SELECT cod_passageiro, nome, cpf, nacionalidade, data_nascimento
   FROM passageiros CROSS JOIN p
   WHERE CAST(cod_passageiro AS TEXT) = p.codigo
      OR nome ILIKE '%' || p.nome || '%'
      OR cpf = p.cpf
   ORDER BY nome
   LIMIT 50;
   ```

2. **Detalhe pode abrir o passageiro errado.** `getPassengerInfo` filtra por
   `nome ILIKE ? OR código = ?` e o front-end usa a primeira linha. Ao clicar em
   "Maria", outro passageiro com "Maria" no nome pode aparecer. Correção: filtrar
   apenas por `p.cod_passageiro = CAST(? AS INTEGER)`.
3. **Histórico incompleto.** Acrescentar em cada voo do `jsonb_agg`: origem,
   destino, `datahora_checkin`, status atual do voo (`vw_status_atual_voo`) e as
   bagagens do passageiro naquele voo (etiqueta, peso, status).

**Critérios de aceite:**

- Buscar só pelo código `2005` retorna exatamente 1 passageiro.
- O perfil de 2005 mostra 2 voos (5004 SBGR→SBPA, 5005 SBGR→KMIA) com as
  bagagens `BAG-2005-01` e `BAG-2005-02`.

## RF13 — Check-in com atribuição de assento

**Consulta:** `checkIn` →
`fn_realizar_checkin(cod_passageiro, cod_voo, partida, assento)`; `assento` é
opcional.

Passos da função:

1. Travar a linha do voo (`FOR UPDATE`) para serializar a escolha de assentos.
2. O status atual do voo deve ser `programado` ou `atrasado`
   (senão: `Check-in indisponível: voo <status>.`).
3. Deve existir `passageiro_voo` com `status = 'comprado'`. Mensagens específicas
   para `realizou_checkin` ("check-in já realizado"), `embarcou`, `no_show` e
   `cancelado`.
4. Janela de check-in (decisão 5 do README): constante na função, desabilitada por
   padrão; quando ativa, `LOCALTIMESTAMP` deve estar entre `partida - 48h` e
   `partida - 1h`.
5. Escolha do assento:
   - assento informado: normalizar (maiúsculas, fileira com 2 dígitos, `8a` vira
     `08A`), verificar que existe em `fn_layout_assentos(qtd_assentos)` e que está
     livre (ou já é do próprio passageiro);
   - assento não informado e o passageiro já tem um válido: manter;
   - caso contrário: sortear um assento livre
     (`ORDER BY random() LIMIT 1`). Sem assento livre: `Voo lotado.`
6. `UPDATE passageiro_voo SET assento = ..., datahora_checkin = LOCALTIMESTAMP,
   status = 'realizou_checkin'`.
7. Retornar o cartão de embarque: nome, `cod_voo`, partida, origem, destino,
   assento e `datahora_checkin`.

**Critérios de aceite:**

- 2001 no voo 5002 sem assento informado: mantém `08C`.
- 2011 no voo 5007 pedindo `8a`: recebe `08A`.
- 2013 no voo 5009 pedindo `17D` (ocupado por 2014): 422 "Assento 17D ocupado".
- 2015 no voo 5002: 422 "check-in já realizado".
- Qualquer passageiro do voo 5004 (concluído): 422.
- Duas chamadas simultâneas sem assento para o mesmo voo nunca recebem o mesmo
  assento.

## RF14 — Despacho de bagagem com etiqueta e comprovante

**Consulta:** `checkBaggage` →
`fn_despachar_bagagem(cod_passageiro, cod_voo, partida, peso)`

Regras:

- O passageiro deve estar com `status = 'realizou_checkin'` nesse voo.
- O voo deve estar `programado` ou `atrasado` e sem `datahora_partida`.
- `0 < peso <= 32` kg (constante, decisão 5 do README).
- Opcional: a soma do peso das bagagens do voo não pode ultrapassar
  `modelo_aeronave.capacidade_carga`.

Etiqueta: `BAG-<cod_passageiro>-<NN>`, com `NN` = maior sufixo já usado pelo
passageiro + 1, em 2 dígitos (formato dos dados de exemplo: `BAG-2005-01`,
`BAG-2005-02`). A PK em `etiqueta` impede duplicação.

Efeito: `INSERT INTO bagagem (..., status, datahora_registro) VALUES (..., 'despachada', LOCALTIMESTAMP)`.

Retorno (comprovante): `etiqueta`, nome, CPF mascarado (`***.***.***-01`),
`cod_voo`, partida, origem, destino, assento, `peso`, `datahora_registro` e total de
bagagens do passageiro no voo.

Consulta complementar **`getBaggageReceipt`** (`etiqueta`): mesmo formato, para
reimprimir o comprovante.

**Critérios de aceite:**

- 2014 no voo 5009 com 20 kg gera `BAG-2014-01` com status `despachada`.
- Para o passageiro 2005 (que já tem `BAG-2005-01` e `BAG-2005-02`), a próxima
  etiqueta calculada é `BAG-2005-03`.
- 2001 no voo 5002 (ainda `comprado`): 422 "check-in necessário".
- Peso 40 kg: 422.

## RF15 — Adicionar passageiro a um voo

No detalhe de um voo programado ou atrasado, a ação **Adicionar passageiro**
permite buscar um passageiro já cadastrado por código, nome ou CPF e confirmar
sua inclusão. A reserva começa com status `comprado` e sem assento; o assento é
atribuído posteriormente no check-in.

`addPassengerToFlight` chama `fn_adicionar_passageiro_voo`, que serializa
inclusões concorrentes por voo, rejeita voos inexistentes ou já iniciados,
passageiros inexistentes, duplicatas e voos sem assentos disponíveis. Os erros de
regra são mostrados na interface com a mensagem retornada pelo banco.
