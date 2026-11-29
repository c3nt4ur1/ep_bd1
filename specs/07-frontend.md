# 07 — Front-end

Estado atual de `frontend/src/App.tsx`: só a tela **Passageiros** usa a API. A
**Visão geral** exibe números e eventos fixos no código (128 voos, 48 aeronaves,
"Voo 2847"...), a data do cabeçalho é fixa ("20 out, 2026") e **Voos** e **Frota**
mostram apenas um aviso.

## 7.1 Organização do código

O arquivo único (~260 linhas, JSX em linhas longas) não comporta as novas telas.
Estrutura sugerida:

```
src/
  api.ts                 # callApi + runQuery(nome, parametros) tipado
  format.ts              # datas pt-BR, status → rótulo/cor, CPF mascarado
  components/            # DataTable, StatusBadge, ConfirmDialog, SeatMap, Receipt
  pages/
    Overview.tsx
    Flights.tsx          # lista + detalhe de voo
    Airports.tsx         # painel de partidas/chegadas
    Fleet.tsx            # lista + detalhe de aeronave
    Passengers.tsx       # tela existente, corrigida
    Reports.tsx
  App.tsx                # layout, navegação, estado da aba
```

Regras gerais:

- Todo erro 4xx da API exibe o `message` retornado (spec 01, seção 1.2).
- Ações de escrita pedem confirmação e, ao concluir, recarregam os dados da tela.
- Voos são identificados no estado da tela pelo par
  `(cod_voo, datahora_estimado_partida)` exatamente como vieram da API.
- Selects de aeroporto, aeronave e status usam `listAirports`, `listAircraft` e as
  listas fixas de status do esquema.

## 7.2 Navegação

`Visão geral`, `Voos`, `Aeroportos`, `Frota`, `Passageiros`, `Relatórios`.

## 7.3 Voos (RF01, RF04–RF08, RF11, RF13, RF14)

**Lista** — filtros: data, origem, destino, aeroporto, status (`searchFlights`).
Colunas: voo, rota, partida prevista/real, chegada prevista/real, aeronave, status
(badge), atraso em minutos.

**Detalhe do voo** (ao clicar numa linha):

- Cabeçalho com status atual e histórico (`getFlightStatusHistory`).
- Cartões de ocupação (`getFlightOccupancy`) e mapa de assentos
  (`getFlightSeatMap`, grade de 6 colunas A–F com corredor entre C e D).
- Tabela de passageiros (`getFlightPassengers`); para voos programados ou
  atrasados, **Adicionar passageiro** busca um cadastro por código, nome ou CPF e
  cria uma reserva em status `comprado`, sem assento, via `addPassengerToFlight`.
  Inclusões respeitam a capacidade e não duplicam uma reserva existente.
- Ações por linha:
  - **Check-in** (status `comprado`): modal com campo de assento opcional ou clique
    no mapa → `checkIn`; mostra o cartão de embarque retornado.
  - **Imprimir cartão**: sempre disponível; recupera com `getBoardingPass` e
    permite imprimir após check-in.
  - **Despachar bagagem**: sempre disponível; o banco valida status do passageiro
    e do voo antes de aceitar o peso informado.
  - **Embarcar** (status `realizou_checkin`) → `boardPassenger`.
    mostra o comprovante (componente `Receipt`) com botão "Imprimir"
    (`window.print()` com CSS `@media print`).
- Barra de ações do voo, habilitadas conforme a máquina de estados (spec 03):
  - **Atualizar status** → `updateFlightStatus`.
  - **Registrar embarque / decolagem / pouso** → `registerFlightEvent`.
  - **Trocar aeronave**: lista de `findAvailableAircraft` com aptas primeiro e o
    motivo das inaptas → `changeFlightAircraft`.
  - **Cancelar voo**: motivo obrigatório → `cancelFlight`; mostra passageiros
    afetados e bagagens pendentes.

## 7.4 Aeroportos (RF02)

Select de aeroporto + data → `getAirportMovements`. Duas colunas (Partidas e
Chegadas) ou uma tabela com coluna "tipo", ordenada por horário previsto. Clique num
voo abre o detalhe de voo.

## 7.5 Frota (RF03, RF09, RF10)

**Lista**: `getAircraftAvailability` sem aeronave e com período padrão "hoje",
mostrando status atual e disponibilidade. Filtro de período editável.

**Detalhe da aeronave**:

- Linha do tempo (`getAircraftHistory`) separada em "Planejamento" e "Histórico".
- Verificar disponibilidade num período → `getAircraftAvailability` com a aeronave.
- Ações:
  - **Iniciar manutenção** (tipo, descrição, data) → `startMaintenance`; exibe os
    voos afetados com atalho para trocar a aeronave ou cancelar.
  - **Encerrar manutenção** → `finishMaintenance`.
  - **Alterar status** (`em_operacao`, `indisponivel`, `fora_de_servico`) →
    `updateAircraftStatus`.

## 7.6 Passageiros (RF12, correções)

- Enviar o nome sem `%` (spec 05, RF12 item 1) e adicionar campo CPF.
- Abrir o perfil por `cod_passageiro` (spec 05, RF12 item 2).
- No histórico, mostrar rota, status do voo e bagagens; clique num voo abre o
  detalhe do voo.
- O atalho "Buscar passageiro" da Visão geral não deve preencher "Maria da Silva"
  fixo.

## 7.7 Relatórios (RF15–RF18)

Uma aba por relatório, cada uma com formulário de parâmetros, tabela de resultado e
um gráfico de barras simples (CSS, sem dependência nova):

| Relatório | Consulta | Parâmetros na tela |
|---|---|---|
| Ocupação | `getOccupancyReport` | início, fim, agrupamento (rota / modelo / rota e modelo) |
| Ranking de atrasos | `getDelayRanking` | início, fim, atraso mínimo (min), critério, quantidade |
| Média de manutenção | `getMaintenanceAverageByModel` | tipo de manutenção (opcional) |
| Aeronaves acima da média | `getAircraftAboveMaintenanceAverage` | data de referência (padrão hoje) |

## 7.8 Visão geral

Substituir os números fixos por dados reais ou remover os cartões. Proposta de
consulta única `getDashboardSummary(data)` retornando: voos do dia por status,
aeronaves por status atual (`vw_status_atual_aeronave`), passageiros com voo no dia
e quantidade de voos atrasados ou cancelados. O gráfico "Movimentação de voos" usa
`getAirportMovements` agregado por hora ou é removido. A "Atividade recente" pode
listar os últimos registros de `status_voo` e `status_aeronave`.

A data do cabeçalho passa a ser a data atual (`new Date()`), com seletor para a data
de operação (útil porque os dados de exemplo são de 21–22/10/2026).

## Critérios de aceite

- Nenhum número ou evento fixo no código aparece como se fosse dado real.
- Cada RF da tabela do README pode ser demonstrado pela interface, sem chamar a API
  manualmente.
- Erros de regra (assento ocupado, transição inválida, aeronave em conflito)
  aparecem com a mensagem do banco.
- `npm run build` sem erros de TypeScript.
