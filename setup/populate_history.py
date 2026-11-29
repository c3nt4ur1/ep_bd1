"""Popula o banco com um histórico sintético de operações, de 2020-01-01 até hoje,
e com os voos já programados para os 6 meses seguintes.

O script APAGA os dados das tabelas do projeto e gera, de forma reprodutível
(mesma semente e mesmo "agora" geram os mesmos dados), uma companhia aérea
fictícia com:

* aeroportos no Brasil, Argentina, Estados Unidos, Portugal e Chile;
* frota que entra em operação, é armazenada na pandemia, passa por manutenções
  programadas e corretivas e, num caso, é devolvida ao arrendador;
* malha de voos ida e volta com horário fixo por número de voo, atrasos
  (inclusive propagados da ida para a volta), cancelamentos, trocas de aeronave
  e o histórico completo de status de cada voo;
* passageiros residentes de cada cidade que viajam e voltam para casa,
  viajantes a negócios frequentes, remarcações de voos cancelados, check-in,
  assentos, no-show, desistências e bagagens (com extravios). Cada passageiro tem
  um nome completo único, com um ou dois sobrenomes;
* voos programados até o dia 1º do mês seguinte a hoje + 6 meses (rodando em
  29/11/2026: até 01/06/2027), com as reservas vendidas até agora e o Carnaval
  de 2027.

Fatos reais que deixam os anos diferentes entre si:

* Pandemia de COVID-19: cancelamentos em massa a partir de 16/03/2020, malha
  a 10% em abril/2020, aeronaves armazenadas (e revisadas no armazenamento),
  ocupação baixa, segunda onda em março-abril/2021, Carnaval de 2021 cancelado
  e desfiles do Rio adiados para abril/2022.
* Fronteiras: Argentina fechada a brasileiros de março/2020 a outubro/2021;
  EUA proibiram a entrada de viajantes vindos do Brasil de 28/05/2020 a
  07/11/2021 (antes disso, voos de repatriação).
* Guerra na Ucrânia (fevereiro/2022): querosene caro reduziu frequências (mais
  no longo curso) e elevou a ocupação; 2022 teve mais atrasos e extravios.
* Campanha de inspeção dos motores Pratt & Whitney GTF (2023-2026): A320neo,
  A321neo e E2 parados por meses (RF17 e RF18).
* Argentina: em 2023 o "dólar blue" lotou os voos para Buenos Aires; a partir
  de 2024 o peso valorizado inverteu o fluxo, com argentinos vindo ao Brasil
  (rota sazonal Florianópolis-Buenos Aires desde dezembro/2024).
* Enchentes no Rio Grande do Sul: Salgado Filho fechado de 03/05/2024 a
  20/10/2024 (voos cancelados e demanda desviada para Florianópolis).
* Falha global de TI (CrowdStrike) em 19/07/2024 e furacão Milton em Miami
  (09-10/10/2024).
* Círio de Nazaré (outubro) e COP30 (novembro/2025) em Belém.
* Copa do Mundo de 2026 nos EUA: voos extras para Miami em junho-julho/2026.

Estratégia da empresa: malha de verão reforçada (Nordeste e Florianópolis) a
partir de dezembro/2022, expansão internacional em 2023 (Lisboa e Santiago na
temporada de neve), foco no Nordeste a partir de 2025 e crescimento da frota.
Sazonalidade: férias de janeiro e julho, Carnaval, dias úteis nas rotas de
negócios, recesso do Congresso em janeiro (Brasília), tempestades de verão à
tarde em SP/RJ/BSB, nevoeiro de inverno de manhã em Curitiba, Porto Alegre,
Confins e Florianópolis e temporada de furacões em Miami.

Todos os horários estão no fuso de Brasília. Os textos gravados não têm
acentos, como em queries/sample_data.sql.

Uso:

    python setup/populate_history.py --dry-run         # só gera e mostra o resumo
    python setup/populate_history.py                   # grava no banco do .env (pede confirmação)
    python setup/populate_history.py --yes --escala 0.5

O volume cresce de forma aproximadamente linear com --escala (a escala 1 gera
cerca de 5,7 mil voos e 800 mil reservas, cerca de 215 MB no PostgreSQL; o
plano gratuito do Supabase tem 500 MB).
"""

from __future__ import annotations

import argparse
import bisect
import math
import random
import sys
import time as cronometro
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

UM_DIA = timedelta(days=1)
INICIO = date(2020, 1, 1)
COD_PRIMEIRO_PASSAGEIRO = 10001


def ts(texto: str) -> datetime:
    return datetime.fromisoformat(texto)


def mins(valor: float) -> timedelta:
    return timedelta(minutes=valor)


def horas(valor: float) -> timedelta:
    return timedelta(hours=valor)


def dias(valor: float) -> timedelta:
    return timedelta(days=valor)


def no_minuto(valor: datetime) -> datetime:
    return valor.replace(second=0, microsecond=0)


def no_segundo(valor: datetime) -> datetime:
    return valor.replace(microsecond=0)


def arred5(minutos: float) -> int:
    return int(5 * round(minutos / 5))


def arred5_dt(valor: datetime) -> datetime:
    valor = no_minuto(valor)
    resto = valor.minute % 5
    return valor + mins(5 - resto) if resto >= 3 else valor - mins(resto)


def em_temporada(dia: date, inicio: tuple[int, int], fim: tuple[int, int]) -> bool:
    """Indica se o dia está entre (mês, dia) de início e de fim, inclusive (pode virar o ano)."""
    md = (dia.month, dia.day)
    if inicio <= fim:
        return inicio <= md <= fim
    return md >= inicio or md <= fim


def segundo_domingo_outubro(ano: int) -> date:
    primeiro = date(ano, 10, 1)
    return primeiro + timedelta(days=(6 - primeiro.weekday()) % 7 + 7)


# ---------------------------------------------------------------------------
# Dados de referência
# ---------------------------------------------------------------------------

AEROPORTOS = [
    # cod_icao, nome, cidade, pais, latitude, longitude, altitude (m)
    ("SBGR", "Aeroporto Internacional de Sao Paulo/Guarulhos", "Sao Paulo", "Brasil", -23.435556, -46.473056, 750),
    ("SBGL", "Aeroporto Internacional do Rio de Janeiro/Galeao", "Rio de Janeiro", "Brasil", -22.809999, -43.250557, 9),
    ("SBBR", "Aeroporto Internacional de Brasilia", "Brasilia", "Brasil", -15.871100, -47.918625, 1066),
    ("SBSV", "Aeroporto Internacional de Salvador", "Salvador", "Brasil", -12.908611, -38.322498, 20),
    ("SBPA", "Aeroporto Internacional Salgado Filho", "Porto Alegre", "Brasil", -29.994428, -51.171429, 3),
    ("SBCF", "Aeroporto Internacional de Belo Horizonte", "Belo Horizonte", "Brasil", -19.624443, -43.971943, 828),
    ("SBRJ", "Aeroporto Santos Dumont", "Rio de Janeiro", "Brasil", -22.910461, -43.163254, 3),
    ("SAEZ", "Aeroporto Internacional Ministro Pistarini", "Buenos Aires", "Argentina", -34.822222, -58.535833, 20),
    ("KMIA", "Miami International Airport", "Miami", "Estados Unidos", 25.795361, -80.290111, 3),
    ("SBRF", "Aeroporto Internacional do Recife/Guararapes", "Recife", "Brasil", -8.126389, -34.923056, 10),
    ("SBFZ", "Aeroporto Internacional de Fortaleza", "Fortaleza", "Brasil", -3.776283, -38.532556, 25),
    ("SBFL", "Aeroporto Internacional de Florianopolis", "Florianopolis", "Brasil", -27.670278, -48.547500, 5),
    ("SBBE", "Aeroporto Internacional de Belem/Val de Cans", "Belem", "Brasil", -1.379278, -48.476250, 16),
    ("SBCT", "Aeroporto Internacional Afonso Pena", "Curitiba", "Brasil", -25.528475, -49.175775, 911),
    ("LPPT", "Aeroporto Humberto Delgado", "Lisboa", "Portugal", 38.781311, -9.135919, 114),
    ("SCEL", "Aeroporto Internacional Arturo Merino Benitez", "Santiago", "Chile", -33.392975, -70.785803, 474),
]
CIDADE = {a[0]: a[2] for a in AEROPORTOS}
PAIS = {a[0]: a[3] for a in AEROPORTOS}
COORD = {a[0]: (a[4], a[5]) for a in AEROPORTOS}


@dataclass(frozen=True)
class Modelo:
    cod: int
    fabricante: str
    nome: str
    assentos: int
    carga: float
    autonomia: int


MODELOS = {
    1: Modelo(1, "Airbus", "A320neo", 186, 18600.00, 6300),
    2: Modelo(2, "Boeing", "737-800", 189, 20800.00, 5765),
    3: Modelo(3, "Embraer", "E195-E2", 146, 13200.00, 4800),
    4: Modelo(4, "Airbus", "A321neo", 220, 21500.00, 7400),
    5: Modelo(5, "Boeing", "787-9", 296, 34000.00, 14140),
    6: Modelo(6, "Embraer", "E190-E2", 114, 11200.00, 5280),
    7: Modelo(7, "ATR", "72-600", 70, 7500.00, 1528),
}

# cod, modelo, ano de fabricação, observações, base, entrada na frota, saída da frota.
# As aeronaves 1001 a 1008 mantêm os dados de queries/sample_data.sql.
FROTA = [
    (1001, 1, 2021, "Aeronave principal da rota domestica", "SBGR", "2021-03-18 08:00", None),
    (1002, 2, 2019, "Configuracao economica", "SBGL", "2019-07-02 09:00", None),
    (1003, 3, 2022, "Aeronave regional", "SBBR", "2022-02-14 08:00", None),
    (1004, 4, 2023, "Aeronave de alta capacidade", "SBGR", "2023-04-24 08:00", None),
    (1005, 5, 2020, "Aeronave para voos internacionais", "SBGR", "2020-01-20 10:00", None),
    (1006, 6, 2024, "Aeronave regional nova", "SBBR", "2024-03-11 08:00", None),
    (1007, 1, 2018, "Aeronave em reserva operacional", "SBGR", "2018-09-03 08:00", None),
    (1008, 2, 2017, "Aeronave aguardando revisao", "SBGL", "2017-05-15 08:00", None),
    (1009, 2, 2011, "Aeronave mais antiga da frota, devolvida ao arrendador em 2024", "SBGR",
     "2012-02-01 08:00", "2024-01-31 10:00"),
    (1010, 2, 2014, "Configuracao economica", "SBBR", "2014-11-10 08:00", None),
    (1011, 1, 2019, "Assentos com espaco extra nas primeiras fileiras", "SBGR", "2019-10-21 08:00", None),
    (1012, 3, 2020, "Aeronave regional", "SBGL", "2020-02-17 08:00", None),
    (1013, 5, 2018, "Aeronave de longo curso", "SBGR", "2018-12-05 08:00", None),
    (1014, 4, 2024, "Aeronave de alta capacidade", "SBGR", "2024-08-26 08:00", None),
    (1015, 7, 2016, "Turboelice regional", "SBRJ", "2016-06-01 08:00", None),
    (1016, 7, 2021, "Turboelice regional", "SBPA", "2021-07-19 08:00", None),
    (1017, 6, 2025, "Reforco da frota regional para a COP30", "SBBR", "2025-10-13 08:00", None),
    (1018, 5, 2023, "Aeronave de longo curso (rota de Lisboa)", "SBGR", "2023-05-29 08:00", None),
]

# Armazenamento na pandemia: (início, reativação, tipo e descrição da manutenção
# feita antes da volta, duração em dias). A manutenção termina na reativação.
PARQUEADAS = {
    1005: ("2020-03-28 10:00", "2021-10-25 08:00", "Inspecao preventiva",
           "Reativacao apos armazenamento prolongado (COVID-19)", 14),
    1008: ("2020-03-26 09:00", "2020-08-10 07:00", "Grande revisao",
           "Revisao estrutural realizada durante o armazenamento (COVID-19)", 46),
    1009: ("2020-03-26 11:00", "2020-12-01 07:00", "Grande revisao",
           "Revisao estrutural e troca do trem de pouso durante o armazenamento", 55),
    1010: ("2020-03-27 10:00", "2021-06-14 07:00", "Inspecao preventiva",
           "Reativacao apos armazenamento prolongado (COVID-19)", 9),
    1015: ("2020-03-27 15:00", "2020-07-06 07:00", "Inspecao preventiva",
           "Reativacao apos armazenamento prolongado (COVID-19)", 6),
}

# Campanha de inspeção dos motores GTF (Pratt & Whitney): aeronave, início, dias.
CAMPANHA_GTF = [
    (1007, "2023-10-02", 96), (1011, "2023-11-20", 121), (1001, "2024-02-12", 71),
    (1012, "2024-04-08", 89), (1004, "2024-06-03", 112), (1003, "2024-09-16", 65),
    (1014, "2025-03-10", 76), (1006, "2025-07-21", 58), (1011, "2026-03-02", 47),
    (1001, "2026-05-18", 39),
]
MOTOR_GTF = {1: "PW1100G", 4: "PW1100G", 3: "PW1900G", 6: "PW1900G"}

# Situação atual da frota, relativa a "agora": aeronave, dias desde o início,
# tipo, descrição e dias que ainda faltam (a aeronave não recebe voos nesse período).
MANUTENCOES_ABERTAS = [
    (1008, 38, "Grande revisao", "Check C - revisao estrutural programada", 12),
    (1003, 52, "Inspecao de motor",
     "Inspecao boroscopica dos discos de turbina do motor PW1900G (boletim de servico Pratt & Whitney)", 25),
    (1011, 0.8, "Corretiva", "Colisao com ave (bird strike) no pouso em Guarulhos: inspecao do motor 2", 2),
]
INDISPONIVEL_AGORA = (1006, 2, 4)  # aeronave, dias desde o início, dias que ainda faltam

DESCRICOES = {
    "Manutencao de rotina": (
        "Inspecao diaria estendida e troca de filtros",
        "Lubrificacao do trem de pouso e verificacao de freios",
        "Verificacao dos sistemas de cabine e iluminacao",
        "Troca de oleo dos motores",
        "Inspecao de pneus e freios",
        "Teste dos sistemas de navegacao",
    ),
    "Inspecao preventiva": (
        "Inspecao dos sistemas hidraulicos",
        "Inspecao estrutural de fuselagem",
        "Revisao dos sistemas de ar-condicionado e pressurizacao",
        "Inspecao boroscopica dos motores",
        "Check A completo",
        "Revisao dos sistemas de combustivel",
    ),
    "Grande revisao": (
        "Check C - revisao estrutural programada",
        "Check D - revisao estrutural completa",
        "Revisao geral de motores e trem de pouso",
        "Revisao estrutural com pintura e reconfiguracao de cabine",
    ),
    "Corretiva": (
        "Falha no sistema hidraulico detectada no pre-voo",
        "Colisao com ave (bird strike)",
        "Pane no APU",
        "Vazamento de combustivel na asa",
        "Troca de pneu do trem principal",
        "Falha no sensor de angulo de ataque",
        "Rachadura no para-brisa",
        "Falha no sistema de pressurizacao",
        "Dano causado por granizo",
        "Falha no reversor do motor",
    ),
}


@dataclass(eq=False)
class Rota:
    """Par de aeroportos operado em ida (a -> b) e volta (b -> a) pela mesma aeronave."""

    numero: int  # voo de ida do primeiro horário; a volta é numero + 1, o horário s soma 2*s
    a: str
    b: str
    freq: float  # rotações por semana com --escala 1, antes de sazonalidade e eventos
    horarios: tuple[str, ...]
    modelos: tuple[int, ...]  # em ordem de preferência
    perfil: str
    inicio: date | None = None
    lf: float = 0.0  # ajuste de ocupação próprio da rota

    def __post_init__(self) -> None:
        self.distancia = distancia_km(self.a, self.b)
        self.turbo = self.modelos[0] == 7
        self.internacional = PAIS[self.a] != PAIS[self.b]
        self.longo = self.perfil in ("eua", "europa")
        velocidade, fixo = (470, 25) if self.turbo else (820, 35)
        self.bloco = arred5(self.distancia / velocidade * 60 + fixo)
        if self.perfil == "eua":
            self.solo = 12 * 60  # a aeronave passa o dia em Miami
        elif self.perfil == "europa":
            self.solo = 200
        elif self.turbo:
            self.solo = 30
        elif self.internacional:
            self.solo = 70
        else:
            self.solo = 45
        # solo mínimo para a volta quando a ida chega atrasada
        self.solo_minimo = 150 if self.longo else 25 if self.turbo else 50 if self.internacional else 35

    def toca(self, *icaos: str) -> bool:
        return self.a in icaos or self.b in icaos


def distancia_km(origem: str, destino: str) -> float:
    (lat1, lon1), (lat2, lon2) = COORD[origem], COORD[destino]
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = (math.sin((p2 - p1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2)
    return 2 * 6371 * math.asin(min(1.0, math.sqrt(h)))


ROTAS = [
    Rota(3100, "SBGR", "SBGL", 0.9, ("06:50", "12:40", "18:20"), (1, 2, 3), "negocios", lf=0.02),
    Rota(3200, "SBGR", "SBBR", 0.7, ("07:10", "17:50"), (1, 2, 4), "negocios"),
    Rota(3300, "SBGR", "SBSV", 0.55, ("08:15", "15:30"), (1, 4, 2), "nordeste"),
    Rota(3400, "SBGR", "SBRF", 0.4, ("09:05",), (1, 4, 2), "nordeste"),
    Rota(3450, "SBGR", "SBFZ", 0.3, ("10:20",), (1, 4, 2), "nordeste"),
    Rota(3500, "SBGR", "SBPA", 0.55, ("07:40", "19:10"), (1, 2, 3), "negocios", lf=-0.01),
    Rota(3600, "SBGR", "SBCF", 0.35, ("08:40",), (3, 1, 6), "negocios", lf=-0.03),
    Rota(3650, "SBGR", "SBCT", 0.3, ("06:30",), (3, 6, 1), "negocios", lf=-0.04),
    Rota(3700, "SBGR", "SBFL", 0.25, ("11:30",), (1, 3, 2), "praia_sul"),
    Rota(3800, "SBGR", "SBBE", 0.25, ("13:15",), (1, 2, 4), "norte", inicio=date(2022, 3, 7)),
    Rota(4100, "SBGL", "SBBR", 0.35, ("07:30",), (2, 1, 3), "negocios"),
    Rota(4200, "SBGL", "SBSV", 0.3, ("10:45",), (2, 1), "nordeste"),
    Rota(4300, "SBBR", "SBBE", 0.2, ("09:50",), (3, 6), "norte", inicio=date(2021, 8, 2)),
    Rota(4400, "SBBR", "SBRF", 0.2, ("14:20",), (3, 6, 1), "nordeste"),
    Rota(2100, "SBRJ", "SBCF", 0.45, ("07:15", "17:05"), (7, 6), "regional"),
    Rota(2200, "SBPA", "SBFL", 0.3, ("08:20",), (7,), "regional"),
    Rota(8100, "SBGR", "SAEZ", 0.45, ("09:00", "16:30"), (1, 4, 2), "argentina"),
    Rota(8150, "SBBR", "SAEZ", 0.12, ("10:10",), (1, 2), "argentina"),
    Rota(8200, "SBGR", "SCEL", 0.35, ("08:05",), (1, 4), "chile", inicio=date(2023, 6, 15)),
    Rota(8300, "SBFL", "SAEZ", 0.6, ("12:00",), (1, 4), "argentinos", inicio=date(2024, 12, 15)),
    Rota(8500, "SBGR", "KMIA", 0.35, ("23:05",), (5,), "eua"),
    Rota(8700, "SBGR", "LPPT", 0.25, ("17:30",), (5,), "europa", inicio=date(2023, 6, 15)),
]

# Rotações garantidas no dia de "agora", para o painel do dia ter voos em vários estados.
FORCADAS_HOJE = {3100: 3, 3200: 2, 3300: 1, 3500: 1, 2100: 2, 4100: 1, 8100: 1, 8500: 1}

# Malha mínima (rotações por dia) planejada em dias de eventos, para que eles apareçam nos
# relatórios mesmo com poucas frequências: início da pandemia, enchentes de Porto Alegre,
# falha da CrowdStrike e furacão Milton.
DIAS_ESPECIAIS = [
    (date(2020, 3, 17), date(2020, 3, 31), {3100: 2, 3200: 1, 3300: 1, 3500: 1, 8100: 1, 8500: 1}),
    (date(2024, 4, 29), date(2024, 5, 12), {3500: 1, 2200: 1}),
    (date(2024, 7, 19), date(2024, 7, 19), {3100: 2, 3200: 1, 3300: 1, 2100: 1, 8100: 1}),
    (date(2024, 10, 8), date(2024, 10, 10), {8500: 1}),
]


def minimo_rotacoes(rota: Rota, dia: date, agora: datetime) -> int:
    minimo = FORCADAS_HOJE.get(rota.numero, 0) if dia == agora.date() else 0
    for ini, fim, rotas in DIAS_ESPECIAIS:
        if ini <= dia <= fim and dia < agora.date():
            minimo = max(minimo, rotas.get(rota.numero, 0))
    return minimo

# ---------------------------------------------------------------------------
# Demanda: capacidade (frequência) e ocupação ao longo do tempo
# ---------------------------------------------------------------------------

# Fração da malha doméstica em relação ao planejado antes da pandemia.
PANDEMIA = {
    (2020, 4): 0.10, (2020, 5): 0.10, (2020, 6): 0.18, (2020, 7): 0.28, (2020, 8): 0.38,
    (2020, 9): 0.48, (2020, 10): 0.58, (2020, 11): 0.66, (2020, 12): 0.72,
    (2021, 1): 0.70, (2021, 2): 0.64, (2021, 3): 0.50, (2021, 4): 0.40, (2021, 5): 0.48,
    (2021, 6): 0.58, (2021, 7): 0.68, (2021, 8): 0.74, (2021, 9): 0.80, (2021, 10): 0.85,
    (2021, 11): 0.90, (2021, 12): 0.95, (2022, 1): 0.88, (2022, 2): 0.92,
}
CRESCIMENTO = {2020: 0.95, 2021: 0.95, 2022: 1.0, 2023: 1.0, 2024: 1.05, 2025: 1.10, 2026: 1.12, 2027: 1.14}

# Ocupação média por mês na pandemia (janeiro a dezembro) e por ano depois dela.
OCUPACAO_MES = {
    2020: (0.81, 0.82, None, 0.45, 0.47, 0.55, 0.60, 0.63, 0.66, 0.70, 0.72, 0.75),
    2021: (0.70, 0.68, 0.58, 0.55, 0.62, 0.66, 0.72, 0.74, 0.76, 0.78, 0.80, 0.82),
}
OCUPACAO_ANO = {2022: 0.83, 2023: 0.82, 2024: 0.83, 2025: 0.845, 2026: 0.835}
AJUSTE_MES = (0.04, 0.02, -0.03, -0.03, -0.03, -0.01, 0.05, -0.02, -0.02, -0.01, -0.01, 0.04)

DIA_SEMANA_NEGOCIOS = (1.25, 1.05, 1.05, 1.15, 1.25, 0.55, 0.80)  # segunda a domingo
DIA_SEMANA_REGIONAL = (1.15, 1.05, 1.05, 1.10, 1.15, 0.60, 0.85)
OCUPACAO_DIA_NEGOCIOS = {0: 0.04, 4: 0.04, 5: -0.10, 6: -0.03}

CARNAVAL = {  # terça-feira de Carnaval (2021 não teve; em 2022 só os desfiles do Rio, em abril)
    2020: date(2020, 2, 25), 2022: date(2022, 4, 23), 2023: date(2023, 2, 21),
    2024: date(2024, 2, 13), 2025: date(2025, 3, 4), 2026: date(2026, 2, 17),
    2027: date(2027, 2, 9),
}
CIDADES_CARNAVAL = {"SBSV", "SBRF", "SBGL", "SBRJ"}

COP30 = (date(2025, 11, 1), date(2025, 11, 22))
COPA_2026 = (date(2026, 6, 4), date(2026, 7, 20))
POA_FECHADO = (date(2024, 5, 3), date(2024, 10, 20))


def entre(dia: date, periodo: tuple[date, date]) -> bool:
    return periodo[0] <= dia <= periodo[1]


def foliao(dia: date) -> tuple[date | None, set[str]]:
    c = CARNAVAL.get(dia.year)
    return c, ({"SBGL", "SBRJ"} if dia.year == 2022 else CIDADES_CARNAVAL)


def capacidade_domestica(dia: date) -> float:
    if dia < date(2020, 4, 1):
        fator = CRESCIMENTO[2020]
    else:
        fator = PANDEMIA.get((dia.year, dia.month)) or CRESCIMENTO.get(dia.year, 1.12)
    if date(2022, 4, 1) <= dia <= date(2022, 12, 31):
        fator *= 0.92  # querosene caro (guerra na Ucrânia)
    return fator


def taxa_rota(rota: Rota, dia: date) -> tuple[float, str | None, str | None, float]:
    """Rotações esperadas no dia, observação de todos os voos, observação de voo extra
    e o multiplicador do evento que gera os voos extras."""
    if rota.inicio and dia < rota.inicio:
        return 0.0, None, None, 1.0
    if rota.toca("SBPA") and date(2024, 6, 1) <= dia <= POA_FECHADO[1]:
        return 0.0, None, None, 1.0  # malha de Porto Alegre retirada (maio já estava vendido e foi cancelado)
    perfil = rota.perfil
    taxa = rota.freq / 7.0
    taxa *= CRESCIMENTO.get(dia.year, 1.12) if rota.longo else capacidade_domestica(dia)
    obs_fixa = extra = None
    mult = 1.0
    semana = dia.weekday()

    if perfil in ("negocios", "regional"):
        taxa *= (DIA_SEMANA_NEGOCIOS if perfil == "negocios" else DIA_SEMANA_REGIONAL)[semana]
        if dia.month == 1:
            taxa *= 0.85 * (0.85 if rota.toca("SBBR") else 1.0)  # férias e recesso do Congresso
        elif dia.month == 7:
            taxa *= 0.92
    elif perfil == "nordeste":
        if em_temporada(dia, (12, 15), (2, 28)) or dia.month == 7:
            mult = 1.7 if dia >= date(2022, 12, 1) else 1.4  # malha de verão a partir de dez/2022
            extra = "Voo extra - alta temporada"
        else:
            taxa *= 0.85
        if dia >= date(2025, 3, 1):
            taxa *= 1.2  # foco no Nordeste
    elif perfil == "praia_sul":
        if em_temporada(dia, (12, 15), (3, 5)):
            mult = 2.6 if dia >= date(2022, 12, 1) else 2.0
            extra = "Voo extra - malha de verao"
        else:
            taxa *= 0.7
        if date(2024, 5, 13) <= dia <= POA_FECHADO[1]:
            mult, extra = 1.8, "Operacao especial - Aeroporto de Porto Alegre fechado"
    elif perfil == "norte":
        cirio = segundo_domingo_outubro(dia.year)
        if dia.year >= 2022 and cirio - timedelta(days=4) <= dia <= cirio + UM_DIA:
            mult, extra = 1.8, "Voo extra - Cirio de Nazare"
        if entre(dia, COP30):
            mult, extra = 6.0, "Voo extra - COP30 em Belem"
        if dia.month == 7:
            taxa *= 1.2
    elif perfil == "argentina":
        if date(2020, 4, 1) <= dia <= date(2021, 10, 31):
            return 0.0, None, None, 1.0  # fronteira argentina fechada
        if dia.year == 2023:
            taxa *= 1.5  # "dólar blue": Buenos Aires barata para brasileiros
        elif dia.year == 2024 and dia.month <= 6:
            taxa *= 1.2
        if dia.month == 7:
            taxa *= 1.2
    elif perfil == "argentinos":
        if not em_temporada(dia, (12, 15), (3, 5)):
            return 0.0, None, None, 1.0
        obs_fixa = "Operacao sazonal de verao"
    elif perfil == "chile":
        if not em_temporada(dia, (6, 15), (9, 15)):
            return 0.0, None, None, 1.0
        obs_fixa = "Temporada de neve"
        if dia.month == 7:
            taxa *= 1.3
    elif perfil == "eua":
        if date(2020, 4, 1) <= dia <= date(2020, 5, 27):
            taxa *= 0.3
            obs_fixa = "Voo de repatriacao"
        elif date(2020, 5, 28) <= dia <= date(2021, 11, 7):
            taxa *= 0.3
            obs_fixa = "Operacao restrita - EUA suspenderam a entrada de viajantes vindos do Brasil"
        elif date(2021, 11, 8) <= dia <= date(2021, 12, 31):
            taxa *= 1.3
        if date(2022, 4, 1) <= dia <= date(2022, 12, 31):
            taxa *= 0.7  # querosene caro: longo curso reduzido
        if dia.month in (1, 7, 12):
            taxa *= 1.2
        if entre(dia, COPA_2026):
            mult, extra = 2.5, "Voo extra - Copa do Mundo 2026"
    elif perfil == "europa":
        if dia.month in (7, 12):
            taxa *= 1.2

    carnaval, cidades = foliao(dia)
    if carnaval and rota.toca(*cidades) and abs((dia - carnaval).days) <= 6:
        mult = max(mult, 1.5)
        extra = ("Voo extra - Carnaval fora de epoca (desfiles adiados pela pandemia)"
                 if dia.year == 2022 else "Voo extra - Carnaval")
    return taxa * mult, obs_fixa, extra, mult


def ocupacao_base(dia: date) -> float:
    if dia.year == 2020 and dia.month == 3:
        return 0.79 if dia.day < 16 else 0.38
    if dia.year in OCUPACAO_MES:
        return OCUPACAO_MES[dia.year][dia.month - 1]
    if dia.year == 2022 and dia.month <= 3:
        return (0.74, 0.77, 0.80)[dia.month - 1]
    return OCUPACAO_ANO.get(dia.year, 0.835) + AJUSTE_MES[dia.month - 1]


def ocupacao(perna: Perna, rng: random.Random) -> float:
    """Fração dos assentos com reserva ativa (inclui no-show) quando o voo parte."""
    dia = perna.partida_prev.date()
    rota = perna.rota
    perfil = rota.perfil
    lf = ocupacao_base(dia) + rota.lf
    if perfil == "negocios":
        lf += OCUPACAO_DIA_NEGOCIOS.get(dia.weekday(), 0.0) - (0.04 if dia.month == 1 else 0.0)
    elif perfil in ("nordeste", "praia_sul"):
        alta = em_temporada(dia, (12, 15), (3, 5)) or dia.month == 7
        lf += 0.05 if alta else -0.03
        if perfil == "praia_sul" and date(2024, 5, 13) <= dia <= POA_FECHADO[1]:
            lf += 0.08
    elif perfil == "norte":
        cirio = segundo_domingo_outubro(dia.year)
        if entre(dia, COP30):
            lf += 0.15
        elif dia.year >= 2022 and cirio - timedelta(days=4) <= dia <= cirio + UM_DIA:
            lf += 0.10
    elif perfil == "argentina":
        saindo_do_brasil = perna.origem != "SAEZ"
        if date(2021, 11, 1) <= dia <= date(2021, 12, 31):
            lf += 0.08
        elif dia.year == 2023:
            lf += 0.08 if saindo_do_brasil else 0.04
        elif dia >= date(2024, 7, 1):
            lf += -0.04 if saindo_do_brasil else 0.04
    elif perfil == "argentinos":
        lf += 0.10
    elif perfil == "chile":
        lf += 0.06
    elif perfil == "eua":
        if date(2020, 3, 20) <= dia <= date(2020, 5, 27):
            return min(1.0, max(0.12, rng.gauss(0.85 if perna.destino == "SBGR" else 0.22, 0.06)))
        if date(2020, 5, 28) <= dia <= date(2021, 11, 7):
            return min(1.0, max(0.12, rng.gauss(0.30, 0.07)))
        if date(2021, 11, 8) <= dia <= date(2021, 12, 31):
            lf += 0.12
        if date(2022, 4, 1) <= dia <= date(2022, 12, 31):
            lf += 0.05
        if entre(dia, COPA_2026):
            lf += 0.12
        if dia.month in (1, 7, 12):
            lf += 0.04
    elif perfil == "europa" and dia.month in (7, 12):
        lf += 0.06
    if rota.toca("SBPA") and date(2024, 10, 21) <= dia <= date(2024, 12, 31):
        lf += 0.08  # reabertura do Salgado Filho

    carnaval, cidades = foliao(dia)
    if carnaval:
        delta = (dia - carnaval).days
        if -6 <= delta <= -1:
            lf += 0.12 if perna.destino in cidades else -0.06 if perna.origem in cidades else 0.0
        elif 1 <= delta <= 6:
            lf += 0.12 if perna.origem in cidades else -0.06 if perna.destino in cidades else 0.0
    lf += rng.gauss(0, 0.055)
    return min(1.0, max(0.12, lf))


def vendido(partida: datetime, agora: datetime) -> float:
    """Fração das reservas finais já vendidas, para voos que ainda não partiram
    (cerca de 86% a uma semana, 55% a um mês e 16% a seis meses da partida)."""
    dias_restantes = (partida - agora).total_seconds() / 86400
    return 1.0 if dias_restantes <= 0 else 1 - 0.85 * (1 - math.exp(-dias_restantes / 40))


# ---------------------------------------------------------------------------
# Atrasos e cancelamentos
# ---------------------------------------------------------------------------

# Chance de atraso > 15 min na origem; a propagação da ida para a volta quase dobra o total.
ATRASO_ANO = {2020: 0.035, 2021: 0.06, 2022: 0.115, 2023: 0.09, 2024: 0.085, 2025: 0.08, 2026: 0.075, 2027: 0.075}
FATOR_AEROPORTO = {
    "SBGR": 1.25, "SBRJ": 1.3, "SBCF": 1.05, "SBPA": 1.1, "SBGL": 1.0, "SBBR": 0.85, "SBSV": 0.9,
    "SBRF": 0.8, "SBFZ": 0.75, "SBFL": 1.0, "SBBE": 1.1, "SBCT": 1.35, "SAEZ": 1.15, "KMIA": 1.3,
    "LPPT": 1.25, "SCEL": 0.9,
}
NEVOEIRO = {"SBCT", "SBPA", "SBCF", "SBFL"}
TEMPESTADE = {"SBGR", "SBGL", "SBRJ", "SBBR", "SBCF"}
CAUSAS = (
    ("Trafego aereo intenso", 30), ("Aguardando tripulacao", 12), ("Procedimentos de embarque", 18),
    ("Ajustes operacionais", 15), ("Manutencao corretiva", 10), ("Restricao do controle de trafego aereo", 15),
)
CHUVA_RS = (date(2024, 4, 29), date(2024, 5, 2))
CROWDSTRIKE = date(2024, 7, 19)


def condicao_tempo(icao: str, quando: datetime) -> tuple[str | None, float]:
    mes, hora = quando.month, quando.hour
    if icao in NEVOEIRO and mes in (5, 6, 7, 8) and 5 <= hora < 10:
        return "nevoeiro", 2.4
    if icao in TEMPESTADE and mes in (12, 1, 2, 3) and 13 <= hora <= 21:
        return "tempestade", 1.7
    if icao == "KMIA" and mes in (6, 7, 8, 9, 10) and 12 <= hora <= 21:
        return "tempestade", 1.5
    if icao == "SBBE" and mes in (1, 2, 3, 4, 5) and 13 <= hora <= 19:
        return "tempestade", 1.4
    return None, 1.0


def sortear_atraso(perna: Perna, rng: random.Random) -> tuple[int, str | None]:
    """Atraso de partida em minutos (negativo = adiantado) e a causa, se relevante."""
    t = perna.partida_prev
    p = ATRASO_ANO.get(t.year, 0.14) * FATOR_AEROPORTO.get(perna.origem, 1.0)
    clima, fator = condicao_tempo(perna.origem, t)
    p *= fator
    if perna.origem == "SBGR" and t.hour >= 17:
        p *= 1.15
    evento = None
    if t.date() == CROWDSTRIKE:
        p, evento = max(p, 0.65), "Instabilidade global em sistemas de TI (falha CrowdStrike)"
    elif entre(t.date(), CHUVA_RS) and perna.rota.toca("SBPA"):
        p, evento = max(p, 0.6), "Chuvas intensas no Rio Grande do Sul"
    if rng.random() >= min(p, 0.85):
        return rng.randint(-4, 12), None
    atraso = 16 + rng.expovariate(1 / 38)
    if evento:
        atraso += rng.uniform(20, 90)
    if evento:
        causa = evento
    elif clima and rng.random() < 0.7:
        causa = f"{'Nevoeiro' if clima == 'nevoeiro' else 'Tempestade'} em {CIDADE[perna.origem]}"
    else:
        causa = rng.choices([c for c, _ in CAUSAS], [w for _, w in CAUSAS])[0]
    return min(int(atraso), 420), causa


def prob_cancelamento(perna: Perna) -> tuple[float, str]:
    t = perna.partida_prev
    clima, _ = condicao_tempo(perna.origem, t)
    cidade = CIDADE[perna.origem]
    if entre(t.date(), CHUVA_RS) and perna.rota.toca("SBPA"):
        return 0.30, "Chuvas intensas no Rio Grande do Sul"
    if clima == "nevoeiro":
        p, motivo = 0.03, f"Nevoeiro no aeroporto de {cidade}"
    elif clima == "tempestade":
        p, motivo = 0.008, f"Tempestade no aeroporto de {cidade}"
    else:
        p, motivo = 0.004, ""
    if perna.origem == "KMIA" and t.month in (8, 9, 10):
        p, motivo = max(p, 0.008), "Alerta de tempestade tropical em Miami"
    if t.year == 2022:
        p *= 1.4
    return p, motivo


# ---------------------------------------------------------------------------
# Frota e manutenções
# ---------------------------------------------------------------------------


@dataclass(eq=False)
class Aeronave:
    cod: int
    modelo: int
    ano: int
    obs: str
    base: str
    entrada: datetime
    saida: datetime | None = None
    inicios: list = field(default_factory=list)
    intervalos: list = field(default_factory=list)  # períodos sem voos, ordenados e disjuntos
    manutencoes: list = field(default_factory=list)  # [inicio, fim | None, tipo, descricao]
    parqueamentos: list = field(default_factory=list)
    indisponivel_desde: datetime | None = None
    ocupada_ate: datetime = datetime.min
    voos: int = 0

    def conflito(self, ini: datetime, fim: datetime):
        i = bisect.bisect_left(self.inicios, fim) - 1
        if i >= 0 and self.intervalos[i][1] > ini:
            return self.intervalos[i]
        return None

    def bloquear(self, ini: datetime, fim: datetime) -> None:
        i = bisect.bisect_left(self.inicios, ini)
        self.inicios.insert(i, ini)
        self.intervalos.insert(i, (ini, fim))

    def manutencao(self, ini: datetime, fim: datetime | None, tipo: str, descricao: str,
                   bloqueio_ate: datetime | None = None) -> None:
        self.bloquear(ini, bloqueio_ate or fim)
        self.manutencoes.append([ini, fim, tipo, descricao])


def montar_frota(rng: random.Random, agora: datetime) -> dict[int, Aeronave]:
    frota = {}
    for cod, modelo, ano, obs, base, entrada, saida in FROTA:
        if ts(entrada) <= agora - UM_DIA:  # com --agora antigo, as aeronaves futuras ficam de fora
            frota[cod] = Aeronave(cod, modelo, ano, obs, base, ts(entrada), ts(saida) if saida else None)

    # 1. Armazenamento na pandemia (pode estar em curso se --agora for antigo).
    for cod, (ini, reativacao, tipo, descricao, duracao) in PARQUEADAS.items():
        a = frota.get(cod)
        ini, reativacao = ts(ini), ts(reativacao)
        if a is None or ini > agora:
            continue
        inicio_manut = (reativacao - dias(duracao)).replace(hour=8, minute=0)
        a.parqueamentos.append((ini, reativacao))
        a.bloquear(ini, inicio_manut)
        if inicio_manut <= agora:
            a.manutencao(inicio_manut, reativacao if reativacao <= agora else None, tipo, descricao,
                         bloqueio_ate=reativacao)
        else:
            a.bloquear(inicio_manut, reativacao)

    # 2. Situação atual (manutenções em aberto e aeronave indisponível).
    def cabe(a: Aeronave | None, ini: datetime, fim: datetime) -> bool:
        return (a is not None and ini >= a.entrada + dias(20) and not (a.saida and a.saida <= fim)
                and a.conflito(ini - horas(12), fim) is None)

    for cod, dias_atras, tipo, descricao, faltam in MANUTENCOES_ABERTAS:
        ini = agora - dias(dias_atras)
        ini = ini.replace(hour=8, minute=0) if dias_atras >= 1 else arred5_dt(ini)
        if cabe(frota.get(cod), ini, agora + dias(faltam)):
            frota[cod].manutencao(ini, None, tipo, descricao, bloqueio_ate=agora + dias(faltam))
    cod, dias_atras, faltam = INDISPONIVEL_AGORA
    inicio = (agora - dias(dias_atras)).replace(hour=14, minute=10, second=0, microsecond=0)
    if cabe(frota.get(cod), inicio, agora + dias(faltam)):
        frota[cod].indisponivel_desde = inicio
        frota[cod].bloquear(inicio, agora + dias(faltam))

    # 3. Campanha dos motores GTF (só as que terminam antes de agora e não colidem).
    for cod, inicio, duracao in CAMPANHA_GTF:
        a = frota.get(cod)
        if a is None:
            continue
        ini = ts(f"{inicio} 08:00")
        fim = (ini + dias(duracao)).replace(hour=17, minute=30)
        if fim > agora - horas(1) or ini < a.entrada + dias(20) or a.conflito(ini - UM_DIA, fim + UM_DIA):
            continue
        a.manutencao(ini, fim, "Inspecao de motor",
                     f"Inspecao boroscopica dos discos de turbina do motor {MOTOR_GTF[a.modelo]} "
                     "(boletim de servico Pratt & Whitney)")

    # 4. Manutenções periódicas e corretivas avulsas, nos intervalos livres.
    for a in frota.values():
        planejar_periodicas(a, rng, agora)
    return frota


def planejar_periodicas(a: Aeronave, rng: random.Random, agora: datetime) -> None:
    inicio = max(a.entrada + dias(20), datetime(2020, 1, 1))
    limite = agora - horas(1)
    if a.saida:
        limite = min(limite, a.saida - dias(2))
    velha = a.ano <= 2014
    larga = a.modelo == 5

    def inserir(ini: datetime, duracao: timedelta, tipo: str) -> None:
        hora, minuto = ini.hour, ini.minute
        for _ in range(4):
            fim = no_minuto(ini + duracao)
            fim = fim.replace(minute=fim.minute - fim.minute % 10)
            if fim > limite or ini < inicio:
                return
            colide = a.conflito(ini - horas(12), fim + horas(12))
            if colide is None:
                a.manutencao(ini, fim, tipo, rng.choice(DESCRICOES[tipo]))
                return
            ini = (colide[1] + dias(rng.uniform(1, 4))).replace(hour=hora, minute=minuto)

    grandes_fixas = [m[0] for m in a.manutencoes if m[2] == "Grande revisao"]
    t = inicio + dias(rng.uniform(30, 700))
    while t < limite:
        if all(abs((t - g).days) >= 500 for g in grandes_fixas):
            duracao = rng.uniform(18, 30) * (1.5 if velha else 1.0) * (1.3 if larga else 1.0)
            inserir(t.replace(hour=7, minute=30), dias(duracao), "Grande revisao")
        t += dias(rng.uniform(700, 780))

    t = inicio + dias(rng.uniform(20, 180))
    while t < limite:
        inserir(t.replace(hour=8, minute=0), dias(rng.uniform(3, 6) * (1.3 if larga else 1.0)),
                "Inspecao preventiva")
        t += dias(rng.uniform(160, 200))

    t = inicio + dias(rng.uniform(5, 90))
    while t < limite:
        inserir(t.replace(hour=22, minute=rng.choice((0, 30))), horas(rng.uniform(14, 40)),
                "Manutencao de rotina")
        t += dias(rng.uniform(65, 100))

    taxa_anual = 1.6 if velha else 0.8
    t = inicio + dias(rng.expovariate(taxa_anual / 365.25))
    while t < limite:
        duracao = min(max(rng.lognormvariate(math.log(48), 0.8), 6), 480)
        inserir(no_minuto(t).replace(minute=0), horas(duracao), "Corretiva")
        t += dias(rng.expovariate(taxa_anual / 365.25))


def escolher_aeronave(rng: random.Random, rota: Rota, ini: datetime, fim: datetime,
                      por_modelo: dict[int, list[Aeronave]], excluir: Aeronave | None = None):
    candidatas, pesos = [], []
    for ordem, cod_modelo in enumerate(rota.modelos):
        if MODELOS[cod_modelo].autonomia < rota.distancia:
            continue
        for a in por_modelo[cod_modelo]:
            if a is excluir or a.entrada > ini - horas(12) or (a.saida and a.saida < fim + horas(1)):
                continue
            if a.ocupada_ate > ini or a.conflito(ini, fim):
                continue
            peso = (3.0, 1.6, 1.0)[ordem] * (2.5 if a.base == rota.a else 1.0) / (1 + a.voos / 300)
            candidatas.append(a)
            pesos.append(peso)
    if not candidatas:
        return None
    return rng.choices(candidatas, pesos)[0]


# ---------------------------------------------------------------------------
# Voos
# ---------------------------------------------------------------------------


@dataclass(eq=False)
class Perna:
    rota: Rota
    cod_voo: int
    origem: str
    destino: str
    partida_prev: datetime
    chegada_prev: datetime
    ida: bool
    obs: str | None = None
    aeronave: int = 0
    criado: datetime | None = None
    bloco_real: float = 0.0
    var_embarque: float = 0.0
    atraso: int = 0
    anuncios: list = field(default_factory=list)  # (datahora, nova previsão, causa)
    partida_real: datetime | None = None
    chegada_real: datetime | None = None
    embarque_real: datetime | None = None
    troca: tuple | None = None  # (datahora, aeronave antiga, aeronave nova, motivo)
    cancelado_em: datetime | None = None
    motivo: str | None = None
    remarcar: float = 0.85
    par: Perna | None = None
    # estado visível em "agora"
    estado: str = "antes"
    registros: list = field(default_factory=list)
    partida_vis: datetime | None = None
    chegada_vis: datetime | None = None
    embarque_vis: datetime | None = None
    ativos: int = 0
    assentos: int = 0


def montar_rotacoes(rng: random.Random, agora: datetime, escala: float, fim: date):
    rotacoes = []
    inauguradas = set()
    dia = INICIO
    while dia <= fim:
        for rota in ROTAS:
            taxa, obs_fixa, obs_extra, mult = taxa_rota(rota, dia)
            if taxa <= 0:
                continue
            taxa *= escala
            n = int(taxa) + (1 if rng.random() < taxa - int(taxa) else 0)
            n = min(max(n, minimo_rotacoes(rota, dia, agora)), len(rota.horarios))
            if n == 0:
                continue
            for s in sorted(rng.sample(range(len(rota.horarios)), n)):
                obs = obs_fixa
                if obs is None and obs_extra and rng.random() < 1 - 1 / mult:
                    obs = obs_extra
                if rota.inicio and rota.numero not in inauguradas:
                    inauguradas.add(rota.numero)
                    obs = f"Voo inaugural {CIDADE[rota.a]} - {CIDADE[rota.b]}"
                rotacoes.append(criar_rotacao(rng, rota, dia, s, obs))
        dia += UM_DIA
    rotacoes.sort(key=lambda r: r[1].partida_prev)
    return rotacoes


def criar_rotacao(rng: random.Random, rota: Rota, dia: date, slot: int, obs: str | None):
    hh, mm = map(int, rota.horarios[slot].split(":"))
    ajuste_grade = ((dia.year * 7 + rota.numero) % 5 - 2) * 5  # a grade muda um pouco a cada ano
    partida = datetime(dia.year, dia.month, dia.day, hh, mm) + mins(ajuste_grade)
    chegada = partida + mins(rota.bloco)
    partida_volta = arred5_dt(chegada + mins(rota.solo))
    numero = rota.numero + 2 * slot
    ida = Perna(rota, numero, rota.a, rota.b, partida, chegada, True, obs)
    volta = Perna(rota, numero + 1, rota.b, rota.a, partida_volta, partida_volta + mins(rota.bloco), False, obs)
    for perna in (ida, volta):
        perna.par = volta if perna is ida else ida
        espera = rng.uniform(8, 30) if rng.random() < 0.06 else 0.0  # espera para pouso
        perna.bloco_real = max(rota.bloco * 0.88, rota.bloco + rng.gauss(-2, 6) + espera)
        perna.var_embarque = rng.uniform(-4, 6)
    return rota, ida, volta


def horario_criacao(perna: Perna, rng: random.Random, agora: datetime) -> datetime:
    dep = perna.partida_prev
    if date(2020, 4, 1) <= dep.date() <= date(2021, 6, 30):
        antecedencia = rng.uniform(7, 35)  # malha replanejada em cima da hora na pandemia
    elif perna.obs and perna.obs.startswith("Voo extra"):
        antecedencia = rng.uniform(25, 75)
    else:
        antecedencia = rng.uniform(45, 120)
    criado = (dep - dias(antecedencia)).replace(hour=rng.randint(8, 18), minute=rng.randrange(0, 60, 5),
                                                second=0, microsecond=0)
    if criado > agora - horas(2):  # voo distante: a malha foi publicada nos últimos dois meses
        criado = (agora - dias(rng.uniform(1, 60))).replace(minute=rng.randrange(0, 60, 5), second=0,
                                                              microsecond=0)
    return min(criado, no_minuto(agora - horas(2)))


def definir_atraso(perna: Perna, atraso: int, causa: str | None, rng: random.Random,
                   anuncio: datetime | None = None) -> None:
    rota = perna.rota
    perna.atraso = atraso
    perna.partida_real = no_minuto(perna.partida_prev + mins(atraso))
    perna.chegada_real = no_minuto(perna.partida_real + mins(perna.bloco_real))
    antecedencia = 20 if rota.turbo else 50 if rota.internacional else 35
    perna.embarque_real = no_minuto(perna.partida_real - mins(antecedencia + perna.var_embarque))
    perna.anuncios = []
    if atraso <= 15:
        return
    t1 = anuncio or no_minuto(perna.partida_prev - mins(rng.uniform(15, 75)))
    t1 = min(t1, perna.partida_real - mins(10))
    final = arred5_dt(perna.partida_real)
    if atraso > 120 and anuncio is None:
        previa = arred5_dt(perna.partida_prev + mins(atraso * rng.uniform(0.35, 0.65)))
        t2 = min(no_minuto(t1 + mins(rng.uniform(30, 90))), perna.partida_real - mins(8))
        if t2 > t1 + mins(5) and previa > t1:
            perna.anuncios = [(t1, previa, causa), (t2, final, causa)]
            return
    perna.anuncios = [(t1, final, causa)]


def cancelar(perna: Perna, quando: datetime, motivo: str, remarcar: float) -> None:
    perna.cancelado_em = max(no_minuto(quando), perna.criado + horas(1))
    perna.motivo = motivo
    perna.remarcar = remarcar
    perna.partida_real = perna.chegada_real = perna.embarque_real = None
    perna.anuncios = [a for a in perna.anuncios if a[0] < perna.cancelado_em]


def cancelamento_planejado(rota: Rota, ida: Perna, volta: Perna, rng: random.Random, agora: datetime):
    """Cancelamentos decididos antes do dia do voo: (horário, motivo, prob. de remarcação)."""
    dep = ida.partida_prev
    dia = dep.date()
    if date(2021, 7, 1) <= dia and dep < agora - UM_DIA and rng.random() < (0.009 if dia.year == 2022 else 0.006):
        motivo = ("Falta de tripulacao na retomada da demanda" if dia.year == 2022
                  else "Readequacao da malha aerea")
        return dep - dias(rng.uniform(1, 20)), motivo, 0.95
    if date(2020, 3, 17) <= dia <= date(2020, 3, 31):
        if rota.perfil in ("argentina", "argentinos"):
            p, motivo = 1.0, "Fronteira argentina fechada (COVID-19)"
        elif rota.perfil == "eua":
            p, motivo = 0.75, "Reducao da malha internacional (COVID-19)"
        else:
            p = 0.35 + 0.6 * min(1.0, (dia - date(2020, 3, 17)).days / 7)
            motivo = "Reducao emergencial da malha aerea (COVID-19)"
        if rng.random() < p:
            inf, sup = ts("2020-03-16 09:00"), min(dep - horas(3), ts("2020-03-24 18:00"))
            quando = inf + (sup - inf) * rng.random() if sup > inf else dep - horas(2)
            return quando, motivo, 0.12
    if date(2020, 4, 1) <= dia <= date(2021, 6, 30) and rng.random() < 0.07:
        return dep - dias(rng.uniform(2, 9)), "Consolidacao de voos por baixa demanda (COVID-19)", 0.9
    if rota.toca("SBPA") and ts("2024-05-03 06:00") <= dep < ts("2024-06-01 00:00"):
        if dep < ts("2024-05-13 00:00"):
            quando = ts("2024-05-03 06:30") if dep >= ts("2024-05-03 07:00") else dep - mins(40)
            return quando, "Aeroporto Salgado Filho fechado - enchentes no Rio Grande do Sul", 0.2
        return (ts("2024-05-09 18:00"), "Fechamento do Salgado Filho prorrogado - enchentes no Rio Grande do Sul",
                0.2)
    if rota.perfil == "eua":
        dias_voo = {ida.partida_prev.date(), ida.chegada_prev.date(), volta.partida_prev.date()}
        if dias_voo & {date(2024, 10, 9), date(2024, 10, 10)}:
            return ts("2024-10-08 14:00"), "Furacao Milton - operacoes restritas no aeroporto de Miami", 0.9
    return None


def operar(rotacoes, frota: dict[int, Aeronave], rng: random.Random, agora: datetime):
    """Escolhe a aeronave de cada rotação e define o que aconteceu com cada perna."""
    por_modelo = defaultdict(list)
    for a in frota.values():
        por_modelo[a.modelo].append(a)
    pernas = []
    descartadas = 0
    limite_imprevistos = agora - UM_DIA
    for rota, ida, volta in rotacoes:
        ini, fim = ida.partida_prev - mins(60), volta.chegada_prev + mins(60)
        ida.criado = volta.criado = horario_criacao(ida, rng, agora)
        planejado = cancelamento_planejado(rota, ida, volta, rng, agora)
        aeronave = escolher_aeronave(rng, rota, ini, fim, por_modelo)
        if aeronave is None:
            if planejado is None:
                descartadas += 1  # sem aeronave: o voo nem entra na malha
                continue
            opcoes = [a for m in rota.modelos for a in por_modelo[m]
                      if a.entrada < ini and (not a.saida or a.saida > fim)]
            if not opcoes:
                descartadas += 1
                continue
            aeronave = rng.choice(opcoes)

        if planejado:
            quando, motivo, remarcar = planejado
            cancelar(ida, quando, motivo, remarcar)
            cancelar(volta, quando + mins(2), motivo, remarcar)
        else:
            extra = 0
            idade = 2 if aeronave.ano <= 2014 else 1.3 if aeronave.ano <= 2018 else 1.0
            if ida.partida_prev < agora - dias(6) and rng.random() < 0.006 * idade:
                aeronave, extra = falha_antes_da_partida(rota, ida, volta, aeronave, por_modelo, rng, agora)
            if not ida.cancelado_em:
                operar_pernas(rota, ida, volta, extra, rng, limite_imprevistos)

        ida.aeronave = volta.aeronave = aeronave.cod
        if not ida.cancelado_em:
            aeronave.ocupada_ate = max(fim, (volta.chegada_real or volta.chegada_prev) + mins(40))
            aeronave.voos += 2
        pernas += [ida, volta]
    return pernas, descartadas


def falha_antes_da_partida(rota, ida, volta, aeronave, por_modelo, rng, agora):
    """Pane descoberta antes da ida: manutenção corretiva e troca de aeronave (RF04)
    ou cancelamento da rotação."""
    falha = no_minuto(max(ida.partida_prev - mins(rng.uniform(45, 240)), aeronave.ocupada_ate + mins(10)))
    duracao = horas(min(max(rng.lognormvariate(math.log(40), 0.8), 6), 240))
    fim_manut = no_minuto(falha + duracao)
    if falha >= ida.partida_prev - mins(20) or fim_manut > agora - horas(1) \
            or aeronave.conflito(falha - horas(12), fim_manut + horas(12)):
        return aeronave, 0
    descricao = rng.choice(DESCRICOES["Corretiva"])
    aeronave.manutencao(falha, fim_manut, "Corretiva", descricao)
    nova = escolher_aeronave(rng, rota, ida.partida_prev - mins(60), volta.chegada_prev + mins(60),
                             por_modelo, excluir=aeronave)
    if nova is None:
        motivo = f"Manutencao nao programada da aeronave {aeronave.cod}"
        quando = min(falha + mins(rng.uniform(15, 50)), ida.partida_prev - mins(10))
        cancelar(ida, quando, motivo, 0.9)
        cancelar(volta, quando + mins(2), motivo, 0.9)
        return aeronave, 0
    quando = no_minuto(falha + mins(rng.uniform(10, 40)))
    troca = (quando, aeronave.cod, nova.cod, f"manutencao nao programada ({descricao.lower()})")
    ida.troca = volta.troca = troca
    return nova, int(rng.uniform(25, 80))


def operar_pernas(rota, ida, volta, extra, rng, limite_imprevistos):
    # cancelamento da ida por clima ou problema operacional (só no passado)
    if ida.partida_prev < limite_imprevistos:
        p, motivo = prob_cancelamento(ida)
        if rng.random() < p:
            motivo = motivo or rng.choice(("Condicoes meteorologicas adversas", "Falta de tripulacao disponivel",
                                           "Problema tecnico na aeronave", "Readequacao da malha aerea"))
            quando = cancelamento_no_dia(ida, motivo, rng)
            cancelar(ida, quando, motivo, 0.9)
            cancelar(volta, quando + mins(rng.uniform(3, 20)),
                     f"Cancelamento em cadeia: aeronave nao decolou de {CIDADE[ida.origem]}", 0.9)
            return

    atraso, causa = sortear_atraso(ida, rng)
    if extra and extra > atraso:
        atraso, causa = extra, "Troca de aeronave"
    definir_atraso(ida, atraso, causa, rng)

    if volta.partida_prev < limite_imprevistos:
        p, motivo = prob_cancelamento(volta)
        if rng.random() < p:
            motivo = motivo or rng.choice(("Condicoes meteorologicas adversas", "Falta de tripulacao disponivel",
                                           "Problema tecnico na aeronave"))
            cancelar(volta, cancelamento_no_dia(volta, motivo, rng), motivo, 0.9)
            return
    propagar_para_volta(rota, ida, volta, rng)


def propagar_para_volta(rota, ida, volta, rng, anuncio=None):
    pronto = ida.chegada_real + mins(rota.solo_minimo)
    propagado = (pronto - volta.partida_prev).total_seconds() / 60
    atraso, causa = sortear_atraso(volta, rng)
    if propagado > max(atraso, 0):
        atraso, causa = int(propagado) + rng.randint(0, 10), "Chegada tardia da aeronave"
    definir_atraso(volta, atraso, causa, rng, anuncio=anuncio if atraso > 15 else None)


def cancelamento_no_dia(perna: Perna, motivo: str, rng: random.Random) -> datetime:
    """Cancelamento perto da partida; em 60% dos casos o voo fica atrasado antes."""
    dep = perna.partida_prev
    if rng.random() < 0.6:
        anuncio = no_minuto(dep - mins(rng.uniform(20, 60)))
        previsao = arred5_dt(dep + mins(rng.uniform(40, 120)))
        perna.anuncios = [(anuncio, previsao, motivo)]
        return dep + mins(rng.uniform(20, 150))
    perna.anuncios = []
    return dep - mins(rng.uniform(40, 240))


def ajustar_presente(pernas: list[Perna], agora: datetime, rng: random.Random) -> dict:
    """Garante, perto de "agora", um voo atrasado e um cancelado ainda por partir."""
    destaques = {}
    futuras = sorted((p for p in pernas if not p.cancelado_em and p.partida_prev >= agora + mins(40)),
                     key=lambda p: p.partida_prev)
    proximas = [p for p in futuras if p.partida_prev <= agora + horas(10)] or futuras[:3]
    if proximas:
        p = proximas[0]
        anuncio = no_minuto(agora - mins(rng.uniform(5, 30)))
        causa = rng.choice(("Chegada tardia da aeronave", "Condicoes meteorologicas", "Trafego aereo intenso"))
        definir_atraso(p, int(rng.uniform(50, 110)), causa, rng, anuncio=anuncio)
        if p.ida:
            propagar_para_volta(p.rota, p, p.par, rng)
        destaques["atrasado"] = p
    atrasado = destaques.get("atrasado")
    candidatas = [p for p in futuras if p.ida and agora + horas(3) <= p.partida_prev <= agora + horas(36)
                  and atrasado not in (p, p.par)]
    if candidatas:
        p = rng.choice(candidatas)
        quando = agora - mins(rng.uniform(40, 150))
        cancelar(p, quando, "Readequacao da malha aerea", 0.95)
        cancelar(p.par, quando + mins(2), "Readequacao da malha aerea", 0.95)
        destaques["cancelado"] = p
    return destaques


def materializar(perna: Perna, agora: datetime) -> None:
    """Monta o histórico de status visível em "agora" e os horários já registrados."""
    eventos = []
    if perna.troca:
        eventos.append((perna.troca[0], 0, "troca", perna.troca))
    for anuncio in perna.anuncios:
        eventos.append((anuncio[0], 1, "atraso", anuncio))
    if perna.cancelado_em:
        eventos.append((perna.cancelado_em, 2, "cancelado", None))
    elif perna.partida_real:
        eventos.append((perna.partida_real, 3, "em_voo", None))
        eventos.append((perna.chegada_real, 4, "concluido", None))
    eventos.sort(key=lambda e: (e[0], e[1]))

    primeiro = min((e[0] for e in eventos), default=perna.criado)
    criado = min(perna.criado, primeiro - horas(1))
    registros = [(criado, "programado", "Voo criado")]
    atual = "programado"
    for quando, _, tipo, dado in eventos:
        if quando <= registros[-1][0]:
            quando = registros[-1][0] + mins(1)
        if quando > agora:
            break
        if tipo == "troca":
            registros.append((quando, atual, f"Aeronave alterada de {dado[1]} para {dado[2]}: {dado[3]}"))
        elif tipo == "atraso":
            atual = "atrasado"
            registros.append((quando, atual, f"Nova previsao de partida: {dado[1]:%d/%m %H:%M} ({dado[2]})"))
        elif tipo == "cancelado":
            atual = "cancelado"
            registros.append((quando, atual, perna.motivo))
        elif tipo == "em_voo":
            atual = "em_voo"
            registros.append((quando, atual, "Decolagem registrada"))
        else:
            atual = "concluido"
            registros.append((quando, atual, "Pouso registrado"))
    perna.registros = registros
    perna.estado = ("cancelado" if atual == "cancelado"
                    else "partiu" if atual in ("em_voo", "concluido") else "antes")
    perna.partida_vis = perna.partida_real if perna.estado == "partiu" else None
    perna.chegada_vis = perna.chegada_real if atual == "concluido" else None
    visivel = perna.estado != "cancelado" and perna.embarque_real and perna.embarque_real <= agora
    perna.embarque_vis = perna.embarque_real if visivel else None


# ---------------------------------------------------------------------------
# Passageiros
# ---------------------------------------------------------------------------

NOMES = {
    # estilo: (nomes femininos, nomes masculinos, sobrenomes)
    "br": (
        ("Maria", "Ana", "Juliana", "Fernanda", "Patricia", "Camila", "Aline", "Amanda", "Bruna", "Jessica",
         "Leticia", "Mariana", "Gabriela", "Beatriz", "Larissa", "Vanessa", "Natalia", "Renata", "Carla",
         "Daniela", "Luciana", "Adriana", "Sandra", "Tatiana", "Priscila", "Bianca", "Isabela", "Laura", "Sofia",
         "Helena", "Alice", "Valentina", "Manuela", "Livia", "Giovanna", "Rafaela", "Carolina", "Viviane",
         "Simone", "Claudia", "Raquel", "Lucia", "Debora", "Heloisa", "Luana", "Yasmin", "Clara", "Cecilia",
         "Lorena", "Melissa", "Isadora", "Marina", "Elisa", "Vitoria", "Sarah", "Rebeca", "Nicole", "Lavinia",
         "Esther", "Emanuelly", "Agatha", "Mirela", "Catarina", "Olivia", "Antonella", "Liz", "Maite", "Aurora",
         "Eloa", "Stella", "Ingrid", "Tamires", "Thais", "Michele", "Kelly", "Cristiane", "Eliane", "Rosana",
         "Marcia", "Silvia", "Regina", "Monica", "Vera", "Denise", "Fabiana", "Karina", "Paula", "Andreia",
         "Elaine", "Sabrina", "Barbara", "Caroline", "Flavia", "Gisele", "Joana", "Lais", "Milena", "Noemi",
         "Pietra", "Rosa", "Teresa", "Vivian", "Yara", "Bernadete", "Celia", "Dalva", "Edna", "Francisca",
         "Graziela", "Iara", "Jaqueline", "Kamila", "Luiza", "Marta", "Nathalia", "Poliana", "Rita", "Sueli",
         "Tania", "Valeria", "Ana Clara", "Maria Eduarda", "Ana Luiza", "Maria Clara", "Ana Beatriz", "Ana Paula",
         "Maria Luiza", "Maria Fernanda", "Ana Carolina", "Maria Julia", "Ana Julia", "Maria Alice",
         "Maria Helena", "Ana Laura", "Maria Cecilia"),
        ("Jose", "Joao", "Antonio", "Francisco", "Carlos", "Paulo", "Pedro", "Lucas", "Luiz", "Marcos", "Gabriel",
         "Rafael", "Daniel", "Marcelo", "Bruno", "Eduardo", "Felipe", "Rodrigo", "Gustavo", "Guilherme",
         "Fernando", "Fabio", "Leonardo", "Thiago", "Diego", "Andre", "Ricardo", "Vinicius", "Matheus", "Henrique",
         "Sergio", "Roberto", "Leandro", "Renato", "Alexandre", "Arthur", "Davi", "Bernardo", "Heitor", "Miguel",
         "Samuel", "Enzo", "Murilo", "Caio", "Otavio", "Igor", "Wagner", "Julio", "Mauricio", "Theo", "Lorenzo",
         "Benicio", "Nicolas", "Joaquim", "Isaac", "Lucca", "Anthony", "Ravi", "Gael", "Benjamin", "Bento",
         "Emanuel", "Vicente", "Raul", "Rogerio", "Sandro", "Silvio", "Tiago", "Valter", "Vitor", "William",
         "Yuri", "Adriano", "Alan", "Alberto", "Alex", "Anderson", "Augusto", "Cesar", "Claudio", "Cristiano",
         "Danilo", "Douglas", "Edson", "Elias", "Emerson", "Everton", "Fabricio", "Flavio", "Geraldo", "Gilberto",
         "Hugo", "Ivan", "Jefferson", "Jonas", "Jorge", "Juliano", "Kaique", "Luciano", "Manoel", "Marcio",
         "Mario", "Milton", "Nelson", "Orlando", "Osvaldo", "Patrick", "Reinaldo", "Robson", "Ronaldo", "Rubens",
         "Saulo", "Sebastiao", "Teodoro", "Ulisses", "Washington", "Wesley", "Benedito", "Joao Pedro",
         "Joao Vitor", "Pedro Henrique", "Luiz Felipe", "Carlos Eduardo", "Jose Carlos", "Paulo Roberto",
         "Joao Gabriel", "Joao Miguel", "Pedro Lucas", "Luiz Gustavo", "Jose Roberto", "Luiz Henrique",
         "Marco Antonio", "Joao Lucas"),
        ("Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira", "Lima", "Gomes",
         "Costa", "Ribeiro", "Martins", "Carvalho", "Almeida", "Lopes", "Soares", "Fernandes", "Vieira",
         "Barbosa", "Rocha", "Dias", "Nascimento", "Andrade", "Moreira", "Nunes", "Marques", "Machado", "Mendes",
         "Freitas", "Cardoso", "Ramos", "Goncalves", "Santana", "Teixeira", "Araujo", "Correia", "Moura",
         "Cavalcanti", "Campos", "Pinto", "Monteiro", "Batista", "Castro", "Farias", "Duarte", "Medeiros",
         "Rezende", "Barros", "Fonseca", "Siqueira", "Azevedo", "Tavares", "Borges", "Melo", "Prado", "Miranda",
         "Coelho", "Brito", "Pires", "Aguiar", "Albuquerque", "Amaral", "Antunes", "Arruda", "Assis", "Bastos",
         "Bezerra", "Braga", "Brandao", "Bueno", "Cabral", "Caldeira", "Camargo", "Carneiro", "Chaves",
         "Cordeiro", "Cortez", "Couto", "Cruz", "Cunha", "Dantas", "Esteves", "Fagundes", "Falcao", "Figueiredo",
         "Franco", "Frota", "Furtado", "Galvao", "Garcia", "Godoy", "Guedes", "Guerra", "Guimaraes", "Jardim",
         "Junqueira", "Lacerda", "Leal", "Leite", "Lemos", "Lins", "Lobo", "Loureiro", "Luz", "Macedo",
         "Magalhaes", "Maia", "Malta", "Mattos", "Meireles", "Menezes", "Mesquita", "Moraes", "Mota", "Muniz",
         "Neves", "Nogueira", "Novaes", "Paiva", "Pacheco", "Padilha", "Pedrosa", "Peixoto", "Pimentel", "Porto",
         "Prates", "Queiroz", "Rabelo", "Rangel", "Reis", "Ribas", "Rios", "Sales", "Salgado", "Sampaio",
         "Sanches", "Seixas", "Serra", "Severo", "Simoes", "Sobral", "Toledo", "Torres", "Trindade", "Valadares",
         "Vasconcelos", "Veloso", "Viana", "Vidal", "Xavier", "Bittencourt", "Becker", "Schneider", "Weber",
         "Kramer", "Rossi", "Bianchi", "Fontana", "Marchetti", "Tanaka", "Nakamura", "Haddad", "Khoury",
         "Abdala", "Salomao", "Matos", "Bento", "Damasceno", "Estrela", "Ferraz", "Gusmao", "Holanda", "Lessa",
         "Louzada", "Marinho", "Nobrega", "Oliva", "Quintela", "Sardinha",
         "Teles", "Uchoa", "Vale", "Zanella"),
    ),
    "es": (
        ("Sofia", "Valentina", "Martina", "Camila", "Lucia", "Julieta", "Florencia", "Agustina", "Micaela",
         "Paula", "Carolina", "Victoria", "Josefina", "Catalina", "Milagros", "Rocio", "Belen", "Daniela",
         "Antonella", "Emilia", "Renata", "Isabella", "Abril", "Delfina", "Morena", "Guadalupe", "Constanza",
         "Fernanda", "Javiera", "Ximena", "Lorena", "Mercedes", "Pilar", "Natalia", "Romina", "Soledad", "Ana",
         "Maria", "Laura", "Gabriela", "Andrea", "Veronica", "Silvina", "Graciela", "Carla"),
        ("Santiago", "Mateo", "Matias", "Juan", "Nicolas", "Tomas", "Martin", "Lucas", "Facundo", "Joaquin",
         "Agustin", "Federico", "Diego", "Pablo", "Gonzalo", "Ignacio", "Sebastian", "Alejandro", "Franco",
         "Benjamin", "Bautista", "Thiago", "Lautaro", "Valentin", "Felipe", "Emiliano", "Maximiliano", "Ramiro",
         "Rodrigo", "Hernan", "Mariano", "Esteban", "Andres", "Javier", "Fernando", "Ricardo", "Carlos", "Jorge",
         "Luis", "Miguel", "Cristian", "Leandro", "Ezequiel", "Marcos", "Gaston"),
        ("Gonzalez", "Rodriguez", "Fernandez", "Lopez", "Martinez", "Garcia", "Perez", "Sanchez", "Romero",
         "Sosa", "Alvarez", "Torres", "Ruiz", "Ramirez", "Flores", "Acosta", "Benitez", "Medina", "Herrera",
         "Suarez", "Aguirre", "Gimenez", "Gutierrez", "Pereyra", "Rojas", "Molina", "Castro", "Ortiz", "Nunez",
         "Dominguez", "Vargas", "Munoz", "Diaz", "Morales", "Navarro", "Silva", "Cabrera", "Rios", "Luna",
         "Juarez", "Moreno", "Ramos", "Vega", "Mendez", "Peralta", "Ledesma", "Quiroga", "Ponce", "Figueroa",
         "Godoy", "Correa", "Vera", "Cardozo", "Ferreyra", "Cordoba", "Paz", "Arias", "Villalba", "Maldonado",
         "Cruz", "Campos", "Rivero", "Blanco", "Ojeda", "Coronel", "Miranda", "Escobar", "Bustos", "Soto",
         "Contreras", "Fuentes", "Valenzuela", "Espinoza", "Carrasco", "Vasquez", "Tapia", "Reyes", "Araya",
         "Salazar", "Pizarro", "Mora", "Cortes", "Jimenez", "Guzman", "Salinas", "Carrizo", "Lucero", "Avila",
         "Bravo", "Montenegro"),
    ),
    "pt": (
        ("Ines", "Beatriz", "Leonor", "Matilde", "Mariana", "Carolina", "Margarida", "Catarina", "Rita",
         "Joana", "Sofia", "Madalena", "Francisca", "Mafalda", "Teresa", "Constanca", "Benedita", "Carlota",
         "Clara", "Diana", "Filipa", "Graca", "Helena", "Irene", "Luisa", "Marta", "Patricia", "Raquel", "Sara",
         "Vera", "Lara", "Alice", "Eva", "Ana", "Maria"),
        ("Joao", "Tiago", "Rui", "Nuno", "Diogo", "Goncalo", "Duarte", "Afonso", "Tomas", "Miguel", "Bernardo",
         "Rodrigo", "Francisco", "Martim", "Santiago", "Salvador", "Simao", "Vasco", "Henrique", "Andre",
         "Bruno", "Pedro", "Ricardo", "Hugo", "Fabio", "Sergio", "Jorge", "Antonio", "Manuel", "Paulo", "Luis",
         "Filipe", "Gustavo", "Lourenco", "Dinis"),
        ("Ferreira", "Santos", "Pereira", "Oliveira", "Costa", "Rodrigues", "Martins", "Sousa", "Fernandes",
         "Goncalves", "Gomes", "Lopes", "Marques", "Alves", "Almeida", "Ribeiro", "Pinto", "Carvalho",
         "Teixeira", "Moreira", "Correia", "Mendes", "Nunes", "Soares", "Vieira", "Monteiro", "Cardoso", "Rocha",
         "Neves", "Coelho", "Cruz", "Cunha", "Pires", "Ramos", "Reis", "Simoes", "Antunes", "Matos", "Fonseca",
         "Morais", "Machado", "Lourenco", "Tavares", "Bastos", "Barbosa", "Sa", "Faria", "Freitas", "Henriques",
         "Leite", "Lobo", "Magalhaes", "Miranda", "Moura", "Nogueira", "Paiva", "Pacheco", "Patricio", "Quintas",
         "Rebelo", "Sequeira", "Silva", "Valente", "Vaz", "Brito", "Branco", "Campos", "Castro", "Esteves",
         "Figueiredo", "Jesus", "Melo"),
    ),
    "en": (
        ("Emily", "Sarah", "Jessica", "Ashley", "Jennifer", "Olivia", "Emma", "Madison", "Hannah", "Megan",
         "Rachel", "Lauren", "Elizabeth", "Grace", "Chloe", "Ava", "Sophia", "Isabella", "Mia", "Abigail",
         "Charlotte", "Amelia", "Harper", "Evelyn", "Ella", "Scarlett", "Victoria", "Natalie", "Samantha",
         "Alexis", "Brittany", "Kayla", "Taylor", "Nicole", "Stephanie", "Heather", "Amy", "Michelle", "Melissa",
         "Rebecca", "Katherine", "Allison", "Brooke", "Caroline", "Hailey", "Kimberly", "Lisa", "Linda",
         "Susan", "Karen"),
        ("James", "Michael", "John", "David", "Robert", "Christopher", "Matthew", "Daniel", "Andrew", "Joshua",
         "Ryan", "Brian", "Kevin", "Thomas", "William", "Joseph", "Charles", "Anthony", "Mark", "Steven", "Paul",
         "Jason", "Justin", "Brandon", "Tyler", "Aaron", "Adam", "Nathan", "Zachary", "Kyle", "Eric", "Jacob",
         "Ethan", "Noah", "Logan", "Mason", "Benjamin", "Samuel", "Henry", "Jack", "Owen", "Dylan", "Luke",
         "Austin", "Jordan", "Patrick", "Sean", "Timothy", "Scott", "Gregory"),
        ("Smith", "Johnson", "Williams", "Brown", "Jones", "Miller", "Davis", "Wilson", "Anderson", "Taylor",
         "Thomas", "Moore", "Jackson", "Martin", "Lee", "Thompson", "White", "Harris", "Clark", "Lewis",
         "Walker", "Hall", "Young", "King", "Wright", "Allen", "Scott", "Green", "Baker", "Adams", "Nelson",
         "Hill", "Campbell", "Mitchell", "Roberts", "Carter", "Phillips", "Evans", "Turner", "Parker", "Collins",
         "Edwards", "Stewart", "Morris", "Murphy", "Cook", "Rogers", "Morgan", "Peterson", "Cooper", "Reed",
         "Bailey", "Bell", "Kelly", "Howard", "Ward", "Cox", "Richardson", "Wood", "Watson", "Brooks", "Bennett",
         "Gray", "Hughes", "Price", "Sanders", "Myers", "Long", "Ross", "Foster", "Powell", "Jenkins", "Perry",
         "Russell", "Sullivan", "Fisher", "Henderson", "Coleman", "Simmons", "Patterson", "Reynolds",
         "Hamilton", "Graham", "Wallace", "Hayes", "Gibson", "Ellis", "Stevens", "Murray", "Ford", "Marshall",
         "Owens", "Harrison"),
    ),
    "it": (
        ("Giulia", "Chiara", "Francesca", "Sara", "Martina", "Alessia", "Elisa", "Federica", "Valentina",
         "Giorgia", "Silvia", "Elena", "Paola", "Laura", "Anna", "Roberta", "Serena", "Ilaria", "Beatrice",
         "Aurora", "Ginevra", "Alice", "Greta", "Noemi", "Rebecca"),
        ("Marco", "Luca", "Andrea", "Matteo", "Alessandro", "Lorenzo", "Francesco", "Giuseppe", "Davide",
         "Simone", "Federico", "Riccardo", "Stefano", "Giovanni", "Antonio", "Paolo", "Roberto", "Fabio",
         "Gabriele", "Leonardo", "Tommaso", "Pietro", "Edoardo", "Nicola", "Emanuele"),
        ("Rossi", "Russo", "Ferrari", "Esposito", "Bianchi", "Romano", "Colombo", "Ricci", "Marino", "Greco",
         "Bruno", "Gallo", "Conti", "De Luca", "Mancini", "Costa", "Giordano", "Rizzo", "Lombardi", "Moretti",
         "Barbieri", "Fontana", "Santoro", "Mariani", "Rinaldi", "Caruso", "Ferrara", "Galli", "Martini",
         "Leone", "Longo", "Gentile", "Martinelli", "Vitale", "Lombardo", "Serra", "Coppola", "De Santis",
         "Marchetti", "Parisi", "Villa", "Conte", "Ferri", "Fabbri", "Bianco", "Marini", "Grasso", "Valentini",
         "Messina", "Sala"),
    ),
    "de": (
        ("Anna", "Lena", "Hannah", "Laura", "Lea", "Sophie", "Marie", "Julia", "Lisa", "Katharina", "Johanna",
         "Clara"),
        ("Lukas", "Felix", "Jonas", "Leon", "Maximilian", "Paul", "Elias", "Finn", "Tobias", "Jan", "Moritz",
         "Niklas"),
        ("Muller", "Schmidt", "Schneider", "Fischer", "Weber", "Meyer", "Wagner", "Becker", "Hoffmann", "Schulz",
         "Koch", "Bauer", "Richter", "Klein", "Wolf", "Schroder", "Neumann", "Schwarz"),
    ),
    "fr": (
        ("Camille", "Manon", "Chloe", "Ines", "Lea", "Emma", "Louise", "Jade", "Alice", "Juliette", "Margaux",
         "Pauline"),
        ("Louis", "Hugo", "Lucas", "Arthur", "Jules", "Gabriel", "Raphael", "Nathan", "Theo", "Mathis",
         "Antoine", "Julien"),
        ("Martin", "Bernard", "Dubois", "Thomas", "Robert", "Richard", "Petit", "Durand", "Leroy", "Moreau",
         "Simon", "Laurent", "Lefebvre", "Michel", "Garcia", "David", "Bertrand", "Roux", "Vincent", "Fournier"),
    ),
    "no": (
        ("Ingrid", "Nora", "Emma", "Sofie", "Ida", "Ingeborg", "Sara", "Thea", "Maja", "Kari"),
        ("Lars", "Ole", "Henrik", "Jakob", "Magnus", "Erik", "Sander", "Kristian", "Anders", "Eirik"),
        ("Hansen", "Johansen", "Olsen", "Larsen", "Andersen", "Pedersen", "Nilsen", "Kristiansen", "Jensen",
         "Karlsen", "Johnsen", "Pettersen", "Eriksen", "Berg", "Haugen", "Hagen"),
    ),
    "jp": (
        ("Yui", "Hana", "Sakura", "Aoi", "Rin", "Yuna", "Mei", "Mio", "Saki", "Akari", "Haruka", "Nanami",
         "Misaki", "Ayaka", "Emi", "Kaori", "Keiko", "Naomi", "Rina", "Yuki", "Asuka", "Natsuki", "Megumi",
         "Tomoko", "Yoko"),
        ("Haruto", "Sota", "Yuto", "Ren", "Hiroshi", "Takumi", "Kenta", "Daiki", "Riku", "Kaito", "Takeshi",
         "Kenji", "Satoshi", "Kazuki", "Shota", "Ryota", "Naoki", "Yuji", "Taro", "Ichiro", "Koji", "Makoto",
         "Shin", "Daisuke", "Tetsuya"),
        ("Sato", "Suzuki", "Takahashi", "Tanaka", "Watanabe", "Ito", "Yamamoto", "Nakamura", "Kobayashi", "Kato",
         "Yoshida", "Yamada", "Sasaki", "Yamaguchi", "Matsumoto", "Inoue", "Kimura", "Hayashi", "Shimizu",
         "Yamazaki", "Mori", "Abe", "Ikeda", "Hashimoto", "Yamashita", "Ishikawa", "Nakajima", "Maeda", "Fujita",
         "Ogawa", "Goto", "Okada", "Hasegawa", "Murakami", "Kondo", "Ishii", "Saito", "Sakamoto", "Endo",
         "Aoki"),
    ),
    "cn": (
        ("Wei", "Fang", "Min", "Jing", "Yan", "Li", "Xiu", "Mei", "Ling", "Hui"),
        ("Hao", "Jun", "Tao", "Ming", "Qiang", "Lei", "Bo", "Gang", "Yong", "Jian"),
        ("Wang", "Li", "Zhang", "Liu", "Chen", "Yang", "Huang", "Zhao", "Wu", "Zhou", "Xu", "Sun", "Ma", "Zhu",
         "Hu", "Guo"),
    ),
    "in": (
        ("Priya", "Ananya", "Kavya", "Diya", "Isha", "Aditi", "Neha", "Pooja", "Sneha", "Meera"),
        ("Arjun", "Rohan", "Vikram", "Rahul", "Aditya", "Karan", "Amit", "Sanjay", "Ravi", "Nikhil"),
        ("Sharma", "Patel", "Singh", "Kumar", "Gupta", "Reddy", "Iyer", "Nair", "Mehta", "Joshi", "Rao", "Desai",
         "Kapoor", "Chopra", "Bose", "Verma"),
    ),
    "ke": (
        ("Wanjiru", "Akinyi", "Njeri", "Achieng", "Wambui", "Nyambura", "Atieno", "Chebet", "Wairimu", "Moraa"),
        ("Kamau", "Otieno", "Mwangi", "Kiprono", "Kipchoge", "Njoroge", "Omondi", "Kibet", "Mutua", "Ochieng"),
        ("Odhiambo", "Kariuki", "Wambua", "Kimani", "Kiprop", "Wafula", "Owino", "Cheruiyot", "Maina", "Gitau",
         "Onyango", "Rotich", "Kosgei", "Mbugua", "Nyaga"),
    ),
}

ESTILO = {"br": "br", "ar": "es", "uy": "es", "cl": "es", "pe": "es", "co": "es", "ve": "es", "cu": "es",
          "bo": "es", "us": "en", "gb": "en", "pt": "pt", "ao": "pt", "it": "it", "de": "de", "fr": "fr",
          "no": "no", "jp": "jp", "cn": "cn", "in": "in", "ke": "ke"}
NACIONALIDADE = {
    "br": ("Brasileira", "Brasileiro"), "ar": ("Argentina", "Argentino"), "uy": ("Uruguaia", "Uruguaio"),
    "cl": ("Chilena", "Chileno"), "pe": ("Peruana", "Peruano"), "co": ("Colombiana", "Colombiano"),
    "ve": ("Venezuelana", "Venezuelano"), "cu": ("Cubana", "Cubano"), "bo": ("Boliviana", "Boliviano"),
    "us": ("Estadunidense", "Estadunidense"), "gb": ("Britanica", "Britanico"), "pt": ("Portuguesa", "Portugues"),
    "ao": ("Angolana", "Angolano"), "it": ("Italiana", "Italiano"), "de": ("Alema", "Alemao"),
    "fr": ("Francesa", "Frances"), "no": ("Norueguesa", "Noruegues"), "jp": ("Japonesa", "Japones"),
    "cn": ("Chinesa", "Chines"), "in": ("Indiana", "Indiano"), "ke": ("Queniana", "Queniano"),
}
CONECTORES = {"Silva": "da", "Costa": "da", "Rocha": "da", "Cruz": "da", "Luz": "da", "Santos": "dos",
              "Reis": "dos", "Souza": "de", "Oliveira": "de", "Neves": "das"}
# Chance de usar dois sobrenomes (nunca mais que dois). Quando as combinações com um
# sobrenome se esgotam, gerar_nome passa a usar dois para manter os nomes únicos.
DOIS_SOBRENOMES = {"br": 0.55, "es": 0.35, "pt": 0.6, "en": 0.08, "it": 0.1}
RESIDENTES = {
    "Buenos Aires": (("ar", 92), ("uy", 4), ("br", 4)),
    "Miami": (("us", 55), ("br", 30), ("ve", 7), ("co", 5), ("cu", 3)),
    "Lisboa": (("pt", 60), ("br", 36), ("ao", 4)),
    "Santiago": (("cl", 90), ("pe", 5), ("br", 5)),
}
RESIDENTES_BRASIL = (("br", 975), ("ar", 6), ("pt", 5), ("it", 4), ("bo", 4), ("ve", 4), ("jp", 2))
NACIONALIDADES_COP30 = ("de", "fr", "gb", "no", "cn", "in", "jp", "us", "ke", "co", "pt", "ar", "cl")
PESO_LETRA = {"A": 3.0, "F": 3.0, "C": 2.4, "D": 2.4, "B": 1.0, "E": 1.0}
VOLTA_PARA_CASA = {"biz": 0.95, "lazer": 0.8, "cop": 0.95}


def gerar_cpf(rng: random.Random, usados: set[str]) -> str:
    while True:
        base = [rng.randrange(10) for _ in range(9)]
        if len(set(base)) == 1:
            continue
        d1 = (sum(v * (10 - i) for i, v in enumerate(base)) * 10 % 11) % 10
        d2 = (sum(v * (11 - i) for i, v in enumerate(base + [d1])) * 10 % 11) % 10
        cpf = "".join(map(str, base + [d1, d2]))
        if cpf not in usados:
            usados.add(cpf)
            return cpf


def gerar_nome(rng: random.Random, nacionalidade: str, feminino: bool, usados: set[str]) -> str:
    """Nome completo inédito: um nome (simples ou composto) e um ou dois sobrenomes."""
    estilo = ESTILO[nacionalidade]
    femininos, masculinos, sobrenomes = NOMES[estilo]
    p_dois = DOIS_SOBRENOMES.get(estilo, 0.05)
    for tentativa in range(500):
        partes = [rng.choice(femininos if feminino else masculinos)]
        ultimo = rng.choice(sobrenomes)
        if tentativa >= 20 or rng.random() < p_dois:
            primeiro = rng.choice(sobrenomes)
            if primeiro == ultimo:
                continue
            partes.append(primeiro)
        if estilo == "br" and ultimo in CONECTORES and rng.random() < 0.3:
            partes.append(CONECTORES[ultimo])
        partes.append(ultimo)
        nome = " ".join(partes)
        if nome not in usados:
            usados.add(nome)
            return nome
    raise SystemExit(f"Nomes do estilo '{estilo}' esgotados: amplie as listas em NOMES.")


def horario_checkin(rng: random.Random, partida: datetime, internacional: bool) -> datetime:
    if rng.random() < 0.7:  # online, até 48 h antes
        return no_segundo(partida - horas(rng.triangular(1.2, 47.8, 20)))
    return no_segundo(partida - mins(rng.uniform(50, 210 if internacional else 150)))  # no aeroporto


def layout_assentos(qtd: int) -> list[tuple[str, float]]:
    """Mesmo layout de fn_layout_assentos: 6 por fileira (A-F), fileira com 2 dígitos."""
    assentos = []
    for n in range(1, qtd + 1):
        fileira, letra = (n - 1) // 6 + 1, "ABCDEF"[(n - 1) % 6]
        assentos.append((f"{fileira:02d}{letra}", PESO_LETRA[letra] * (1.25 if fileira <= 5 else 1.0)))
    return assentos


class Simulador:
    """Preenche os voos em ordem cronológica, acompanhando onde cada passageiro está."""

    def __init__(self, rng: random.Random, agora: datetime, modelo_da_aeronave: dict[int, int]):
        self.rng = rng
        self.agora = agora
        self.modelo_da_aeronave = modelo_da_aeronave
        self.layouts = {cod: layout_assentos(m.assentos) for cod, m in MODELOS.items()}
        self.passageiros = []  # linhas da tabela passageiros
        self.casa, self.local, self.livre, self.seq_bagagem = [], [], [], []
        self.residentes = defaultdict(lambda: ([], []))  # cidade -> (negócios, lazer)
        self.cpfs = set()
        self.nomes = set()
        self.filas = defaultdict(list)  # (cidade origem, cidade destino) -> [ini, fim, idx, tipo, prio, seg]
        self.reservas = []
        self.bagagens = []
        self.proxima_limpeza = datetime(2020, 1, 1)

    # -- cadastro -------------------------------------------------------------
    def novo(self, cidade: str, seg: str, quando: datetime, nac: str | None = None) -> int:
        rng = self.rng
        if nac is None:
            tabela = RESIDENTES.get(cidade, RESIDENTES_BRASIL)
            nac = rng.choices([n for n, _ in tabela], [w for _, w in tabela])[0]
        feminino = rng.random() < 0.5
        if seg == "biz":
            idade = rng.randint(26, 62)
        elif rng.random() < 0.1:
            idade = rng.randint(2, 17)
        else:
            idade = int(rng.triangular(18, 82, 33))
        nascimento = quando.date() - timedelta(days=int(idade * 365.25) + rng.randint(0, 364))
        idx = len(self.casa)
        self.passageiros.append((COD_PRIMEIRO_PASSAGEIRO + idx, gerar_nome(rng, nac, feminino, self.nomes),
                                 gerar_cpf(rng, self.cpfs), nascimento,
                                 NACIONALIDADE[nac][0 if feminino else 1]))
        self.casa.append(cidade)
        self.local.append(cidade)
        self.livre.append(datetime.min)
        self.seq_bagagem.append(0)
        if seg in ("biz", "lazer"):
            self.residentes[cidade][0 if seg == "biz" else 1].append(idx)
        return idx

    def residente(self, cidade: str, seg: str, limite: datetime, ja: set[int]) -> int:
        """Morador da cidade que está em casa e livre; às vezes um novo cadastro."""
        rng = self.rng
        negocios, lazer = self.residentes[cidade]
        pool = negocios if seg == "biz" else lazer
        if pool and rng.random() < (0.97 if seg == "biz" else 0.75):
            for _ in range(6):
                if seg == "biz":  # os mais antigos voam muito mais (passageiros frequentes)
                    idx = pool[int(len(pool) * rng.random() ** 2.2)]
                else:
                    idx = pool[rng.randrange(len(pool))]
                if idx not in ja and self.local[idx] == cidade and self.livre[idx] <= limite:
                    return idx
        return self.novo(cidade, seg, limite)

    # -- filas de retorno e remarcação -----------------------------------------
    def expirar(self, entrada, origem: str) -> None:
        idx, tipo = entrada[2], entrada[3]
        if tipo == "retorno" and self.local[idx] == origem:
            self.local[idx] = self.casa[idx]  # voltou por outro meio

    def limpar_filas(self, quando: datetime) -> None:
        for (origem, _), fila in self.filas.items():
            manter = []
            for e in fila:
                if e[1] < quando:
                    self.expirar(e, origem)
                else:
                    manter.append(e)
            fila[:] = manter

    def da_fila(self, o: str, d: str, t: datetime, alvo: int, escolhidos: list, ja: set[int]) -> None:
        fila = self.filas.get((o, d))
        if not fila:
            return
        rng = self.rng
        fila.sort(key=lambda e: (-e[4], e[1]))
        manter = []
        for e in fila:
            ini, fim, idx, tipo, prio, seg = e
            if fim < t:
                self.expirar(e, o)
                continue
            if (len(escolhidos) < alvo and ini <= t and idx not in ja
                    and self.livre[idx] <= t - mins(60)
                    and self.local[idx] == (d if tipo == "casa" else o)
                    and (prio or fim - t < UM_DIA or rng.random() < 0.6)):
                escolhidos.append((idx, tipo, seg))
                ja.add(idx)
            else:
                manter.append(e)
        self.filas[(o, d)] = manter

    # -- voo --------------------------------------------------------------------
    def preencher(self, perna: Perna) -> None:
        rng, agora = self.rng, self.agora
        rota = perna.rota
        o, d = CIDADE[perna.origem], CIDADE[perna.destino]
        t = perna.partida_prev
        dia = t.date()
        if t >= self.proxima_limpeza:
            self.limpar_filas(t)
            self.proxima_limpeza = t + dias(7)
        modelo = self.modelo_da_aeronave[perna.aeronave]
        qtd = MODELOS[modelo].assentos
        estado = perna.estado
        lf = ocupacao(perna, rng)
        if estado == "antes":
            lf *= vendido(t, agora)
        alvo = min(qtd, round(qtd * lf))

        escolhidos, ja = [], set()
        self.da_fila(o, d, t, alvo, escolhidos, ja)
        p_inicio, p_biz = prob_inicio(perna), prob_negocios(perna)
        cop = rota.perfil == "norte" and perna.destino == "SBBE" and date(2025, 10, 28) <= dia <= COP30[1]
        while len(escolhidos) < alvo:
            if cop and rng.random() < 0.35:  # delegações estrangeiras da COP30
                idx = self.novo("COP30", "cop", t, rng.choice(NACIONALIDADES_COP30))
                self.local[idx] = o
                escolhidos.append((idx, "inicio", "cop"))
            else:
                seg = "biz" if rng.random() < p_biz else "lazer"
                if rng.random() < p_inicio:
                    idx = self.residente(o, seg, t - mins(90), ja)
                    escolhidos.append((idx, "inicio", seg))
                else:
                    idx = self.residente(d, seg, t - UM_DIA, ja)
                    escolhidos.append((idx, "casa", seg))
            ja.add(idx)
        desistentes = []
        for _ in range(round(alvo * taxa_desistencia(dia) * rng.uniform(0.5, 1.5))):
            idx = self.residente(o, "lazer", t - mins(90), ja)
            ja.add(idx)
            desistentes.append(idx)

        # status de cada reserva conforme o que aconteceu com o voo
        intl = rota.internacional
        p_no_show = prob_no_show(perna)
        frac_embarque = 0.0
        if estado == "antes" and perna.embarque_vis:
            janela = (perna.partida_real - perna.embarque_vis).total_seconds()
            frac_embarque = min(0.97, (agora - perna.embarque_vis).total_seconds() / max(janela, 60))
        reservas = []  # [idx, tipo, seg, status, checkin, quer_assento, assento]
        for idx, tipo, seg in escolhidos:
            ck = horario_checkin(rng, t, intl)
            if estado == "cancelado":
                com_checkin = ck < perna.cancelado_em and ck <= agora
                reservas.append([idx, tipo, seg, "cancelado", ck if com_checkin else None, com_checkin, None])
            elif estado == "partiu":
                if rng.random() < p_no_show:
                    if rng.random() < 0.4:
                        reservas.append([idx, tipo, seg, "no_show", ck, True, None])
                    else:
                        reservas.append([idx, tipo, seg, "no_show", None, rng.random() < 0.4, None])
                else:
                    reservas.append([idx, tipo, seg, "embarcou", ck, True, None])
            elif ck <= agora:
                status = "embarcou" if rng.random() < frac_embarque else "realizou_checkin"
                reservas.append([idx, tipo, seg, status, ck, True, None])
            else:
                reservas.append([idx, tipo, seg, "comprado", None, rng.random() < 0.45, None])

        # assentos: quem marcou na compra escolhe primeiro, depois a ordem do check-in
        com_assento = sorted((r for r in reservas if r[5]), key=lambda r: r[4] or t - dias(30))
        ordem = sorted(self.layouts[modelo], key=lambda s: math.log(1.0 - rng.random()) / s[1], reverse=True)
        for r, (assento, _) in zip(com_assento, ordem):
            r[6] = assento

        cod_voo = perna.cod_voo
        for r in reservas:
            idx, tipo, seg, status, ck = r[0], r[1], r[2], r[3], r[4]
            cod = COD_PRIMEIRO_PASSAGEIRO + idx
            self.reservas.append((cod, cod_voo, t, r[6], ck, status))
            if status in ("embarcou", "realizou_checkin") or (status == "cancelado" and ck):
                self.despachar(perna, r, cod, estado, intl)
        for idx in desistentes:
            self.reservas.append((COD_PRIMEIRO_PASSAGEIRO + idx, cod_voo, t, None, None, "cancelado"))

        # onde cada passageiro fica depois deste voo
        chegada = perna.chegada_real or perna.chegada_prev
        for idx, tipo, seg, status, *_ in reservas:
            if status in ("embarcou", "realizou_checkin", "comprado"):
                self.local[idx] = d
                self.livre[idx] = chegada
                if tipo == "inicio" and rng.random() < VOLTA_PARA_CASA[seg]:
                    ini, fim = janela_retorno(rng, seg, intl, chegada)
                    self.filas[(d, o)].append([ini, fim, idx, "retorno", 0, seg])
            elif status == "no_show":
                if tipo == "retorno":
                    self.local[idx] = self.casa[idx]
            elif rng.random() < perna.remarcar:  # voo cancelado: remarcação
                self.filas[(o, d)].append([perna.cancelado_em, t + dias(3), idx, tipo, 1, seg])
            elif tipo == "retorno":
                self.local[idx] = self.casa[idx]

        perna.assentos = qtd
        perna.ativos = sum(1 for r in reservas if r[3] != "cancelado")

    def despachar(self, perna: Perna, r: list, cod: int, estado: str, intl: bool) -> None:
        rng, agora = self.rng, self.agora
        idx, seg, status, ck = r[0], r[2], r[3], r[4]
        t = perna.partida_prev
        if seg == "biz":
            p1, p2 = 0.06, 0.0
        elif perna.rota.longo:
            p1, p2 = 0.8, 0.35
        elif intl or seg == "cop":
            p1, p2 = 0.6, 0.2
        else:
            p1, p2 = 0.25, 0.04
        if rng.random() >= p1:
            return
        for _ in range(2 if rng.random() < p2 else 1):
            if ck >= t - horas(3):  # check-in no balcão
                registro = no_segundo(ck + mins(rng.uniform(1, 4)))
            else:  # check-in online e bagagem deixada no aeroporto
                registro = max(ck, no_segundo(t - mins(rng.uniform(50, 160))))
            if registro > agora:
                return
            if status == "cancelado":
                if registro >= perna.cancelado_em:
                    return
                situacao = "entregue"  # devolvida ao passageiro
            elif estado == "partiu":
                if perna.chegada_vis:
                    p = 0.004 * (2.2 if t.year == 2022 else 1.0) * (1.8 if intl else 1.0)
                    situacao = "extraviada" if rng.random() < p else "entregue"
                else:
                    situacao = "despachada"
            else:
                situacao = "registrada" if rng.random() < 0.1 else "despachada"
            if perna.origem == "KMIA":
                peso = rng.gauss(25.5, 4)  # volta de Miami com compras
            elif intl:
                peso = rng.gauss(21, 5)
            else:
                peso = min(rng.gauss(14.5, 4.5), 23)
            self.seq_bagagem[idx] += 1
            self.bagagens.append((f"BAG-{cod}-{self.seq_bagagem[idx]:02d}", cod, perna.cod_voo, t,
                                  round(min(max(peso, 3.0), 32.0), 1), situacao, registro))


def janela_retorno(rng: random.Random, seg: str, intl: bool, chegada: datetime):
    if seg == "biz":
        ini = chegada + horas(rng.uniform(6, 30))
        return ini, ini + horas(rng.uniform(24, 72))
    if seg == "cop":
        ini = chegada + dias(rng.uniform(3, 10))
        return ini, ini + dias(6)
    ini = chegada + dias(rng.uniform(4, 14) if intl else rng.uniform(2, 10))
    return ini, ini + dias(rng.uniform(5, 12))


def prob_inicio(perna: Perna) -> float:
    """Chance de um passageiro novo do voo morar na origem (e não estar voltando para casa)."""
    dia = perna.partida_prev.date()
    perfil = perna.rota.perfil
    if perfil == "eua":
        if date(2020, 3, 16) <= dia <= date(2020, 5, 27):
            return 0.15 if perna.destino == "SBGR" else 0.25  # repatriação
        if date(2020, 5, 28) <= dia <= date(2021, 11, 7):
            return 0.35 if perna.origem == "SBGR" else 0.6
    if perfil == "argentina":
        do_brasil = perna.origem != "SAEZ"
        if dia.year == 2023:
            return 0.85 if do_brasil else 0.55  # brasileiros lotando Buenos Aires
        if dia >= date(2024, 7, 1):
            return 0.6 if do_brasil else 0.85  # argentinos vindo ao Brasil
    if perfil == "argentinos":
        return 0.9 if perna.origem == "SAEZ" else 0.25
    return 0.78


def prob_negocios(perna: Perna) -> float:
    perfil = perna.rota.perfil
    dia = perna.partida_prev.date()
    semana = dia.weekday()
    if perfil == "negocios":
        p = 0.06 if semana == 5 else 0.15 if semana == 6 else 0.36
    elif perfil == "regional":
        p = 0.08 if semana >= 5 else 0.3
    elif perfil == "norte":
        p = 0.25 if entre(dia, COP30) else 0.12
    elif perfil in ("eua", "europa"):
        p = 0.1
    else:
        p = 0.06
    if dia.month in (1, 7):
        p *= 0.6
    if date(2020, 3, 16) <= dia <= date(2021, 6, 30):
        p *= 0.6  # reuniões viraram videochamadas
    return p


def prob_no_show(perna: Perna) -> float:
    dia = perna.partida_prev.date()
    p = 0.045 if perna.rota.perfil in ("negocios", "regional") else 0.03
    if date(2020, 3, 1) <= dia <= date(2021, 6, 30):
        p += 0.025
    return p


def taxa_desistencia(dia: date) -> float:
    if date(2020, 3, 1) <= dia <= date(2020, 4, 30):
        return 0.15
    if date(2020, 5, 1) <= dia <= date(2021, 6, 30):
        return 0.06
    return 0.025


# ---------------------------------------------------------------------------
# Geração completa
# ---------------------------------------------------------------------------


@dataclass
class Dados:
    agora: datetime
    frota: dict
    pernas: list
    descartadas: int
    destaques: dict
    sim: Simulador
    status_aeronave: list
    manutencoes: list
    status_voo: list

    def tabelas(self):
        voos = [(p.cod_voo, p.aeronave, p.origem, p.destino, p.partida_prev, p.chegada_prev,
                 p.partida_vis, p.chegada_vis, p.obs, p.embarque_vis) for p in self.pernas]
        return [
            ("aeroportos", ("cod_icao", "nome", "cidade", "pais", "latitude", "longitude", "altitude"),
             AEROPORTOS),
            ("modelo_aeronave", ("cod_modelo_aeronave", "fabricante", "modelo", "qtd_assentos",
                                 "capacidade_carga", "autonomia_km"),
             [(m.cod, m.fabricante, m.nome, m.assentos, m.carga, m.autonomia) for m in MODELOS.values()]),
            ("aeronaves", ("cod_aeronave", "cod_modelo_aeronave", "ano_fabricacao", "observacoes"),
             [(a.cod, a.modelo, a.ano, a.obs) for a in self.frota.values()]),
            ("status_aeronave", ("cod_status_aeronave", "cod_aeronave", "status", "datahora"),
             self.status_aeronave),
            ("manutencao_aeronave", ("cod_manutencao", "cod_aeronave", "data_inicio", "data_fim",
                                     "tipo_manutencao", "descricao", "duracao_dias"), self.manutencoes),
            ("voo", ("cod_voo", "cod_aeronave", "cod_aeroporto_origem", "cod_aeroporto_destino",
                     "datahora_estimado_partida", "datahora_estimado_chegada", "datahora_partida",
                     "datahora_chegada", "observacoes", "datahora_embarque"), voos),
            ("status_voo", ("cod_status_voo", "cod_voo", "datahora_estimado_partida", "status", "datahora",
                            "descricao"), self.status_voo),
            ("passageiros", ("cod_passageiro", "nome", "cpf", "data_nascimento", "nacionalidade"),
             self.sim.passageiros),
            ("passageiro_voo", ("cod_passageiro", "cod_voo", "datahora_estimado_partida", "assento",
                                "datahora_checkin", "status"), self.sim.reservas),
            ("bagagem", ("etiqueta", "cod_passageiro", "cod_voo", "datahora_estimado_partida", "peso", "status",
                         "datahora_registro"), self.sim.bagagens),
        ]


def fim_da_malha(agora: datetime, meses: int) -> date:
    """Último dia com voos programados: o dia 1º do mês seguinte a hoje + meses
    (rodando em 29/11/2026 com 6 meses: 01/06/2027)."""
    ano, mes = divmod(agora.month + meses, 12)
    return date(agora.year + ano, mes + 1, 1)


def gerar(rng: random.Random, agora: datetime, escala: float, fim: date) -> Dados:
    frota = montar_frota(rng, agora)
    rotacoes = montar_rotacoes(rng, agora, escala, fim)
    pernas, descartadas = operar(rotacoes, frota, rng, agora)
    destaques = ajustar_presente(pernas, agora, rng)
    for perna in pernas:
        materializar(perna, agora)
    pernas.sort(key=lambda p: (p.partida_prev, p.cod_voo))

    sim = Simulador(rng, agora, {a.cod: a.modelo for a in frota.values()})
    for perna in pernas:
        sim.preencher(perna)

    # status das aeronaves e manutenções, numerados em ordem cronológica
    eventos_aeronave, manutencoes = [], []
    for a in frota.values():
        eventos = [(a.entrada, "em_operacao")]
        eventos += [(ini, "indisponivel") for ini, _ in a.parqueamentos]
        for ini, fim, tipo, descricao in a.manutencoes:
            eventos.append((ini, "em_manutencao"))
            if fim:
                eventos.append((fim, "em_operacao"))
            duracao = (fim.date() - ini.date()).days + 1 if fim else None
            manutencoes.append((ini, a.cod, fim, tipo, descricao, duracao))
        if a.saida and a.saida <= agora:
            eventos.append((a.saida, "fora_de_servico"))
        if a.indisponivel_desde:
            eventos.append((a.indisponivel_desde, "indisponivel"))
        eventos_aeronave += [(quando, a.cod, status) for quando, status in sorted(eventos)]
    eventos_aeronave.sort()
    status_aeronave = [(i, cod, status, quando) for i, (quando, cod, status) in enumerate(eventos_aeronave, 1)]
    manutencoes.sort()
    manutencoes = [(i, cod, ini, fim, tipo, descricao, duracao)
                   for i, (ini, cod, fim, tipo, descricao, duracao) in enumerate(manutencoes, 1)]

    registros = []
    for perna in pernas:
        for ordem, (quando, status, descricao) in enumerate(perna.registros):
            registros.append((quando, perna.cod_voo, perna.partida_prev, ordem, status, descricao))
    registros.sort()
    status_voo = [(i, cod, partida, status, quando, descricao)
                  for i, (quando, cod, partida, _, status, descricao) in enumerate(registros, 1)]

    return Dados(agora, frota, pernas, descartadas, destaques, sim, status_aeronave, manutencoes, status_voo)


# ---------------------------------------------------------------------------
# Verificações (as mesmas regras do esquema e das funções PL/pgSQL)
# ---------------------------------------------------------------------------

TRANSICOES = {("programado", "atrasado"), ("programado", "em_voo"), ("programado", "cancelado"),
              ("atrasado", "atrasado"), ("atrasado", "em_voo"), ("atrasado", "cancelado"),
              ("em_voo", "concluido"), ("programado", "programado")}


def verificar(dados: Dados) -> None:
    agora = dados.agora
    erros = []

    def checar(condicao: bool, mensagem: str) -> None:
        if not condicao and len(erros) < 20:
            erros.append(mensagem)

    chaves = Counter((p.cod_voo, p.partida_prev) for p in dados.pernas)
    checar(max(chaves.values()) == 1, "voo com chave repetida")
    por_aeronave = defaultdict(list)
    for p in dados.pernas:
        checar(p.chegada_prev > p.partida_prev, f"voo {p.cod_voo}: chegada antes da partida")
        anterior = None
        for quando, status, _ in p.registros:
            checar(quando <= agora, f"voo {p.cod_voo} {p.partida_prev}: status no futuro")
            if anterior:
                checar(quando > anterior[0], f"voo {p.cod_voo} {p.partida_prev}: status fora de ordem")
                checar((anterior[1], status) in TRANSICOES,
                       f"voo {p.cod_voo} {p.partida_prev}: transicao {anterior[1]} -> {status}")
            anterior = (quando, status)
        if p.estado != "cancelado":
            por_aeronave[p.aeronave].append((p.partida_prev, p.chegada_prev, p.cod_voo))
            if p.embarque_vis and p.partida_vis:
                checar(p.embarque_vis <= p.partida_vis, f"voo {p.cod_voo}: embarque depois da decolagem")
    for cod, voos in por_aeronave.items():
        voos.sort()
        for (_, fim, v1), (ini, _, v2) in zip(voos, voos[1:]):
            checar(ini >= fim, f"aeronave {cod}: voos {v1} e {v2} sobrepostos")

    reservas = Counter((r[0], r[1], r[2]) for r in dados.sim.reservas)
    checar(max(reservas.values()) == 1, "reserva repetida")
    assentos = Counter((r[1], r[2], r[3]) for r in dados.sim.reservas if r[3] and r[5] != "cancelado")
    checar(not assentos or max(assentos.values()) == 1, "assento ocupado duas vezes")
    nomes = Counter(p[1] for p in dados.sim.passageiros)
    checar(max(nomes.values()) == 1, f"nome de passageiro repetido: {nomes.most_common(1)[0][0]}")
    etiquetas = Counter(b[0] for b in dados.sim.bagagens)
    checar(not etiquetas or max(etiquetas.values()) == 1, "etiqueta de bagagem repetida")
    checar(all(0 < b[4] <= 32 for b in dados.sim.bagagens), "peso de bagagem invalido")

    abertas = Counter(m[1] for m in dados.manutencoes if m[3] is None)
    checar(not abertas or max(abertas.values()) == 1, "aeronave com duas manutencoes abertas")
    status_por_aeronave = defaultdict(list)
    for _, cod, status, quando in dados.status_aeronave:
        checar(quando <= agora, f"aeronave {cod}: status no futuro")
        status_por_aeronave[cod].append(status)
    for cod, lista in status_por_aeronave.items():
        checar(all(a != b for a, b in zip(lista, lista[1:])), f"aeronave {cod}: status repetido em sequencia")
        checar((lista[-1] == "em_manutencao") == (abertas.get(cod, 0) == 1),
               f"aeronave {cod}: status atual incoerente com a manutencao aberta")

    viagens = defaultdict(list)
    chegadas = {(p.cod_voo, p.partida_prev): p.chegada_real or p.chegada_prev for p in dados.pernas}
    for cod, cod_voo, partida, _, _, status in dados.sim.reservas:
        if status in ("embarcou", "realizou_checkin", "comprado"):
            viagens[cod].append((partida, chegadas[(cod_voo, partida)]))
    for cod, lista in viagens.items():
        lista.sort()
        for (_, fim), (ini, _) in zip(lista, lista[1:]):
            checar(ini >= fim, f"passageiro {cod}: voos sobrepostos")
    if erros:
        raise SystemExit("Dados inconsistentes:\n  " + "\n  ".join(erros))


# ---------------------------------------------------------------------------
# Resumo
# ---------------------------------------------------------------------------


def imprimir_resumo(dados: Dados) -> None:
    agora = dados.agora
    anos = defaultdict(Counter)
    for p in dados.pernas:
        if p.partida_prev > agora:
            continue
        c = anos[p.partida_prev.year]
        c["voos"] += 1
        if p.estado == "cancelado":
            c["cancelados"] += 1
            continue
        c["assentos"] += p.assentos
        c["ocupados"] += p.ativos
        if p.partida_vis:
            c["partiram"] += 1
            c["atrasados"] += p.partida_vis > p.partida_prev + mins(15)
    for _, _, partida, _, _, status in dados.sim.reservas:
        if status == "embarcou" and partida <= agora:
            anos[partida.year]["embarcados"] += 1
    for _, _, _, partida, _, status, _ in dados.sim.bagagens:
        anos[partida.year]["bagagens"] += 1
        anos[partida.year]["extraviadas"] += status == "extraviada"

    print("\nResumo por ano (voos com partida prevista ate agora)")
    print(f"  {'ano':>4} {'voos':>6} {'cancel.':>8} {'atraso>15':>10} {'ocupacao':>9} "
          f"{'embarques':>10} {'bagagens':>9} {'extrav.':>8}")
    for ano in sorted(anos):
        c = anos[ano]
        print(f"  {ano:>4} {c['voos']:>6} {100 * c['cancelados'] / max(c['voos'], 1):>7.1f}% "
              f"{100 * c['atrasados'] / max(c['partiram'], 1):>9.1f}% "
              f"{100 * c['ocupados'] / max(c['assentos'], 1):>8.1f}% {c['embarcados']:>10} "
              f"{c['bagagens']:>9} {c['extraviadas']:>8}")

    print("\nMedia de dias de manutencao encerrada por modelo (RF17)")
    por_modelo = defaultdict(list)
    for _, cod, _, fim, _, _, duracao in dados.manutencoes:
        if fim:
            por_modelo[dados.frota[cod].modelo].append(duracao)
    for cod_modelo, duracoes in sorted(por_modelo.items(), key=lambda x: -sum(x[1]) / len(x[1])):
        m = MODELOS[cod_modelo]
        print(f"  {m.fabricante + ' ' + m.nome:<16} {len(duracoes):>4} manutencoes, media "
              f"{sum(duracoes) / len(duracoes):6.2f} dias")

    totais = {nome: len(linhas) for nome, _, linhas in dados.tabelas()}
    print("\nLinhas por tabela: " + ", ".join(f"{k} {v}" for k, v in totais.items()))
    if dados.descartadas:
        print(f"Rotacoes sem aeronave disponivel (fora da malha): {dados.descartadas}")
    print(f"Tamanho estimado no PostgreSQL: ~{estimar_mb(totais):.0f} MB")
    imprimir_roteiro(dados)


def estimar_mb(totais: dict[str, int]) -> float:
    # bytes por linha (tabela + índices), medidos num PostgreSQL 17
    fator = {"passageiro_voo": 190, "bagagem": 210, "passageiros": 170, "voo": 260, "status_voo": 210}
    return sum(n * fator.get(t, 200) for t, n in totais.items()) / 1024 / 1024


def imprimir_roteiro(dados: Dados) -> None:
    agora = dados.agora
    print("\nSugestoes para demonstrar as consultas")
    embarques = Counter(r[0] for r in dados.sim.reservas if r[5] == "embarcou")
    if embarques:
        cod, n = embarques.most_common(1)[0]
        nome = dados.sim.passageiros[cod - COD_PRIMEIRO_PASSAGEIRO][1]
        print(f"  RF12  passageiro frequente: {cod} ({nome}), {n} embarques")
    for chave, rotulo in (("atrasado", "voo atrasado agora"), ("cancelado", "cancelamento anunciado hoje")):
        p = dados.destaques.get(chave)
        if p:
            print(f"  RF05  {rotulo}: {p.cod_voo} {p.origem}->{p.destino} partida {p.partida_prev:%Y-%m-%d %H:%M}")
    em_voo = [p for p in dados.pernas if p.estado == "partiu" and not p.chegada_vis]
    for p in em_voo[:2]:
        print(f"  RF06  em voo agora: {p.cod_voo} {p.origem}->{p.destino} partida {p.partida_prev:%Y-%m-%d %H:%M}")
    proximos = [p for p in dados.pernas if p.estado == "antes" and p.partida_prev > agora + horas(3)]
    if proximos:
        p = proximos[0]
        print(f"  RF13  check-in/bagagem: voo {p.cod_voo} de {p.partida_prev:%Y-%m-%d %H:%M} "
              f"({p.origem}->{p.destino})")
    print("  RF15  ocupacao por rota: compare 2020-04-01..2020-06-30 com 2023-01-01..2023-12-31;"
          " Belem em 2025-11-01..2025-11-22 (COP30); Miami em 2026-06-04..2026-07-20 (Copa)")
    print("  RF16  cancelados: 2020-03-15..2020-04-15 (pandemia), 2024-05-01..2024-05-15 (SBPA);"
          " atrasados > 15 min: 2022 inteiro x 2020 inteiro; 2024-07-19 (CrowdStrike)")
    print("  RF17  filtre o tipo 'Inspecao de motor' (campanha GTF) e 'Grande revisao'")
    print("  RF18  referencias 2020-12-31 (armazenamento), 2024-12-31 (GTF) e hoje")


# ---------------------------------------------------------------------------
# Gravação
# ---------------------------------------------------------------------------


def gravar(dados: Dados, confirmar: bool) -> None:
    try:
        import psycopg
    except ImportError as erro:
        raise SystemExit("Dependencia ausente: pip install -r setup/requirements.txt") from erro
    from run_entities_setup import QUERIES_DIR, TABLES, connection_string

    conninfo = connection_string()
    detalhes = psycopg.conninfo.conninfo_to_dict(conninfo)
    alvo = f"{detalhes.get('host', 'localhost')}/{detalhes.get('dbname', '')}"
    if confirmar:
        if not sys.stdin.isatty():
            raise SystemExit("Use --yes fora de um terminal interativo (os dados atuais serao apagados).")
        resposta = input(f"Isso APAGA todos os dados das tabelas do projeto em {alvo}. Digite 'sim' para continuar: ")
        if resposta.strip().lower() != "sim":
            raise SystemExit("Cancelado.")

    migracoes = (QUERIES_DIR / "migrations.sql").read_text(encoding="utf-8")
    operacoes = (QUERIES_DIR / "operations.sql").read_text(encoding="utf-8")
    inicio = cronometro.perf_counter()
    try:
        with psycopg.connect(conninfo) as conn:
            conn.execute("SET LOCAL statement_timeout = 0")
            if conn.execute("SELECT to_regclass('voo') IS NULL").fetchone()[0]:
                conn.execute((QUERIES_DIR / "entities_setup.sql").read_text(encoding="utf-8"))
                print("  tabelas criadas (entities_setup.sql)")
            conn.execute(migracoes)  # garante datahora_embarque, índices e views
            conn.execute("TRUNCATE " + ", ".join(TABLES) + " CASCADE")
            print(f"  dados anteriores apagados em {alvo}")
            with conn.cursor() as cur:
                for tabela, colunas, linhas in dados.tabelas():
                    with cur.copy(f"COPY {tabela} ({', '.join(colunas)}) FROM STDIN") as copia:
                        for linha in linhas:
                            copia.write_row(linha)
                    print(f"  {tabela}: {len(linhas)} linhas")
            conn.execute(migracoes)  # reposiciona as sequências depois dos IDs explícitos
            conn.execute(operacoes)
            conn.execute("ANALYZE " + ", ".join(TABLES))
            tamanho = conn.execute("SELECT pg_size_pretty(sum(pg_total_relation_size(c.oid))) "
                                   "FROM pg_class c WHERE c.relname = ANY(%s) AND c.relkind = 'r'",
                                   (list(TABLES),)).fetchone()[0]
    except psycopg.Error as erro:
        raise SystemExit(f"Falha ao gravar (nada foi alterado): {erro}") from erro
    print(f"Banco populado em {cronometro.perf_counter() - inicio:.0f} s; tabelas do projeto ocupam {tamanho}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Popula o banco com operacoes de 2020-01-01 ate hoje.")
    parser.add_argument("--escala", type=float, default=1.0,
                        help="multiplica a frequencia dos voos (padrao 1; 0.5 gera cerca de metade dos dados)")
    parser.add_argument("--seed", type=int, default=2020, help="semente aleatoria (padrao 2020)")
    parser.add_argument("--agora", type=datetime.fromisoformat, default=None,
                        help="instante tratado como agora, AAAA-MM-DDTHH:MM (padrao: relogio local)")
    parser.add_argument("--meses-futuros", type=int, default=6,
                        help="meses de voos programados depois de hoje, ate o dia 1o do mes seguinte (padrao 6)")
    parser.add_argument("--dry-run", action="store_true", help="so gera, verifica e mostra o resumo")
    parser.add_argument("--yes", action="store_true", help="nao pede confirmacao antes de apagar os dados")
    args = parser.parse_args()

    agora = no_minuto(args.agora or datetime.now())
    if agora.date() < date(2020, 6, 1):
        raise SystemExit("--agora precisa ser posterior a 2020-06-01")
    if args.escala <= 0:
        raise SystemExit("--escala precisa ser positiva")

    inicio = cronometro.perf_counter()
    fim = fim_da_malha(agora, args.meses_futuros)
    print(f"Gerando operacoes de {INICIO} a {agora:%Y-%m-%d %H:%M} e voos programados ate {fim}, "
          f"escala {args.escala}, semente {args.seed}...")
    dados = gerar(random.Random(args.seed), agora, args.escala, fim)
    verificar(dados)
    print(f"Dados gerados e verificados em {cronometro.perf_counter() - inicio:.0f} s.")
    imprimir_resumo(dados)
    if not args.dry_run:
        print()
        gravar(dados, confirmar=not args.yes)


if __name__ == "__main__":
    main()
