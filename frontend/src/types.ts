export type Airport = {
  cod_icao: string;
  nome: string;
  cidade: string;
  pais: string;
};

export type Aircraft = {
  cod_aeronave: number;
  modelo: string;
  fabricante: string;
  qtd_assentos: number;
  status_atual: string | null;
};

/** Row of searchFlights. */
export type FlightRow = {
  cod_voo: number;
  datahora_estimado_partida: string;
  datahora_estimado_chegada: string;
  datahora_partida: string | null;
  datahora_chegada: string | null;
  cod_aeroporto_origem: string;
  cidade_origem: string;
  cod_aeroporto_destino: string;
  cidade_destino: string;
  cod_aeronave: number;
  modelo_aeronave: string;
  status_atual: string | null;
  atraso_partida_min: number | null;
  observacoes: string | null;
};

/** Row of getFlight. */
export type FlightInfo = FlightRow & {
  datahora_embarque: string | null;
  nome_origem: string;
  nome_destino: string;
  qtd_assentos: number;
  datahora_status: string | null;
  descricao_status: string | null;
  distancia_km: number | null;
};

export type FlightStatusRecord = {
  cod_status_voo: number;
  status: string;
  datahora: string;
  descricao: string | null;
};

export type FlightOccupancy = {
  qtd_assentos: number;
  assentos_ocupados: number;
  com_checkin: number;
  embarcados: number;
  no_show: number;
  assentos_livres: number;
  taxa_ocupacao_pct: number;
};

export type FlightPassenger = {
  cod_passageiro: number;
  nome: string;
  cpf: string;
  nacionalidade: string;
  assento: string | null;
  status: string;
  datahora_checkin: string | null;
  qtd_bagagens: number;
  peso_bagagens: number;
};

export type AvailabilityFlight = {
  cod_voo: number;
  datahora_estimado_partida: string;
  datahora_estimado_chegada: string;
  origem: string;
  destino: string;
  status: string | null;
};

/** Row of getAircraftAvailability. */
export type AircraftAvailability = {
  cod_aeronave: number;
  modelo: string;
  qtd_assentos: number;
  status_atual: string | null;
  voos_no_periodo: number;
  manutencao_no_periodo: boolean;
  disponivel: boolean;
  voos: AvailabilityFlight[];
};

/** Row of getAircraft. */
export type AircraftInfo = {
  cod_aeronave: number;
  ano_fabricacao: number;
  observacoes: string | null;
  fabricante: string;
  modelo: string;
  qtd_assentos: number;
  capacidade_carga: number;
  autonomia_km: number;
  status_atual: string | null;
  datahora_status: string | null;
  cod_manutencao_aberta: number | null;
  tipo_manutencao_aberta: string | null;
  descricao_manutencao_aberta: string | null;
  inicio_manutencao_aberta: string | null;
};

/** Row of getAircraftHistory. */
export type AircraftEvent = {
  tipo: 'voo' | 'manutencao' | 'status';
  inicio: string;
  fim: string | null;
  descricao: string;
  situacao: string | null;
  cod_voo: number | null;
  datahora_estimado_partida: string | null;
  planejado: boolean;
};
