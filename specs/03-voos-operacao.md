# 03 — Operação de voos (RF04, RF05, RF06, RF08)

Todas as operações são escritas, implementadas como funções PL/pgSQL em
`queries/operations.sql` (ver spec 01, seções 1.1 e 1.2). Cada função começa
travando o voo:

```sql
SELECT * INTO v_voo FROM voo
WHERE cod_voo = p_cod_voo AND datahora_estimado_partida = p_partida
FOR UPDATE;
IF NOT FOUND THEN
    RAISE EXCEPTION 'Voo % de % não encontrado.', p_cod_voo, p_partida USING ERRCODE = 'P0001';
END IF;
```

O status atual é lido de `vw_status_atual_voo`.

## Criar voo

Na tela **Voos**, o operador pode criar um voo informando número, aeronave,
origem, destino, partida e chegada previstas, além de observações opcionais.
O número pode se repetir em outra data; a chave permanece
`(cod_voo, datahora_estimado_partida)`.

`createFlight` chama `fn_criar_voo` e, atomicamente, cria o voo e seu status
inicial `programado`. A função rejeita números não positivos, aeroportos iguais
ou inexistentes, horários incoerentes, aeronaves que não estejam em operação,
conflitos de horário com voos não cancelados e rotas acima da autonomia da
aeronave.

## Máquina de estados do voo (base de RF05, RF06 e RF08)

| Status atual | Transições permitidas |
|---|---|
| `programado` | `atrasado`, `em_voo`, `cancelado` |
| `atrasado` | `atrasado` (nova previsão), `em_voo`, `cancelado` |
| `em_voo` | `concluido` |
| `concluido` | nenhuma (final) |
| `cancelado` | nenhuma (final) |

Observação: `datahora_estimado_partida` faz parte da chave primária e **não** deve
ser alterada num atraso. A nova previsão vai na `descricao` do registro de status.

## RF05 — Controlar status operacional

**Consulta:** `updateFlightStatus` →
`fn_atualizar_status_voo(cod_voo, partida, novo_status, datahora, descricao)`

| Ordem | Parâmetro | Tipo | Obrigatório |
|---|---|---|---|
| 1 | `cod_voo` | inteiro | sim |
| 2 | `datahora_estimado_partida` | timestamp | sim |
| 3 | `novo_status` | texto | sim |
| 4 | `datahora` | timestamp | não (padrão `LOCALTIMESTAMP`) |
| 5 | `descricao` | texto | não |

Regras:

- Rejeitar transição fora da tabela acima, com mensagem
  `Transição de "<atual>" para "<novo>" não permitida.`
- `datahora` não pode ser anterior ao último registro de status do voo.
- `novo_status = 'em_voo'` tem o mesmo efeito de registrar a decolagem (RF06).
- `novo_status = 'concluido'` tem o mesmo efeito de registrar o pouso (RF06).
- `novo_status = 'cancelado'` delega para `fn_cancelar_voo` (RF08).
- Insere uma linha em `status_voo` e retorna essa linha.

Consulta complementar **`getFlightStatusHistory`** (`cod_voo`, `partida`): todas as
linhas de `status_voo` do voo, em ordem cronológica.

## RF06 — Registrar horário de decolagem, pouso e embarque

**Consulta:** `registerFlightEvent` →
`fn_registrar_evento_voo(cod_voo, partida, evento, datahora)`

`evento` ∈ `embarque`, `decolagem`, `pouso`; `datahora` padrão `LOCALTIMESTAMP`.

| Evento | Pré-condição | Efeito |
|---|---|---|
| `embarque` | status `programado` ou `atrasado` | grava `voo.datahora_embarque` (coluna nova, decisão 1 do README). Status do voo não muda. |
| `decolagem` | status `programado` ou `atrasado`; `datahora_partida` nulo | grava `voo.datahora_partida`; insere status `em_voo` |
| `pouso` | status `em_voo`; `datahora > datahora_partida` | grava `voo.datahora_chegada`; insere status `concluido` |

Embarque por passageiro: **`boardPassenger`** →
`fn_embarcar_passageiro(cod_passageiro, cod_voo, partida)` muda
`passageiro_voo.status` de `realizou_checkin` para `embarcou`. Passageiros com
status `comprado` não podem embarcar sem check-in.

Opcional (a decidir): na decolagem, passageiros ainda em `comprado` ou
`realizou_checkin` passam para `no_show`.

Retorno: a linha atualizada de `voo` com o status atual.

## RF04 — Modificar aeronave atribuída ao voo

**Consultas:**

- `findAvailableAircraft` (`cod_voo`, `partida`): lista aeronaves candidatas para o
  voo, com o motivo de cada uma estar ou não apta (útil para o seletor do
  front-end). Reutiliza as mesmas regras abaixo, em SQL de leitura.
- `changeFlightAircraft` →
  `fn_trocar_aeronave(cod_voo, partida, nova_aeronave, motivo)`.

Regras de validação (cada uma com mensagem própria):

1. O status atual do voo é `programado` ou `atrasado`.
2. A nova aeronave é diferente da atual e existe.
3. O status atual da nova aeronave é `em_operacao`.
4. A nova aeronave não tem outro voo não cancelado cujo intervalo estimado se
   sobreponha ao deste voo:
   `outro.datahora_estimado_partida < v.datahora_estimado_chegada AND outro.datahora_estimado_chegada > v.datahora_estimado_partida`.
5. A capacidade do modelo comporta os passageiros ativos
   (`passageiro_voo.status <> 'cancelado'`).
6. A autonomia do modelo cobre a distância entre os aeroportos (função auxiliar
   `fn_distancia_km(icao_origem, icao_destino)` com a fórmula de Haversine sobre
   `latitude`/`longitude`).

Efeitos:

- `UPDATE voo SET cod_aeronave = <nova>`.
- Passageiros cujo assento não existe no layout do novo modelo (ver spec 05) ficam
  com `assento = NULL` e precisam de nova atribuição.
- Insere em `status_voo` um registro repetindo o status atual, com
  `descricao = 'Aeronave alterada de <antiga> para <nova>: <motivo>'`, para manter o
  histórico da troca.

**Critérios de aceite** (voo 5003 de 21/10 13:00, hoje na aeronave 1003, que está
em manutenção):

- Trocar para 1005 falha por conflito com o voo 5005 (09:00–17:30).
- Trocar para 1006 falha porque a aeronave está `indisponivel`.
- Trocar para 1007 funciona; `searchFlights` passa a mostrar 1007.
- Trocar o voo 5001 (concluído) falha pela regra 1.

## RF08 — Cancelar voo

**Consulta:** `cancelFlight` → `fn_cancelar_voo(cod_voo, partida, motivo)`

Regras:

- Status atual deve ser `programado` ou `atrasado`. Voos `em_voo`, `concluido` ou
  já `cancelado` retornam erro.
- `motivo` é obrigatório.

Efeitos (atômicos):

1. Insere `status_voo` com `status = 'cancelado'` e `descricao = motivo`.
2. `UPDATE passageiro_voo SET status = 'cancelado'` para os passageiros do voo com
   status `comprado` ou `realizou_checkin`.
3. Bagagens do voo não mudam de status (não existe status "cancelada" em
   `bagagem`), mas são listadas no retorno para tratamento manual.

Retorno: uma linha com `cod_voo`, `datahora_estimado_partida`,
`passageiros_afetados` (inteiro) e `bagagens_pendentes` (array de etiquetas).

**Critérios de aceite:**

- Cancelar 5002 retorna `passageiros_afetados = 3` (2001, 2003, 2015) e
  `bagagens_pendentes = {BAG-2003-01}`; os três passam a `cancelado`.
- Cancelar 5001 (concluído) ou 5005 (em voo) retorna 422.
- Cancelar duas vezes o mesmo voo retorna 422 na segunda chamada.
