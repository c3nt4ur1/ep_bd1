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
