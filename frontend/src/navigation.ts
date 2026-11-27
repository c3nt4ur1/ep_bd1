export type PageId = 'overview' | 'flights' | 'airports' | 'fleet' | 'passengers' | 'reports';

/** A flight is identified by its composite key, exactly as returned by the API. */
export type FlightKey = {
  cod_voo: number | string;
  datahora_estimado_partida: string;
};

export type Route = {
  page: PageId;
  flight?: FlightKey;
  aircraft?: number | string;
  passenger?: number | string;
};

export type Navigate = (route: Route) => void;

export type PageProps = {
  route: Route;
  navigate: Navigate;
  /** Operation date chosen in the header (YYYY-MM-DD). */
  operationDate: string;
};

export function flightKey(row: { cod_voo?: unknown; datahora_estimado_partida?: unknown }): FlightKey {
  return {
    cod_voo: row.cod_voo as number,
    datahora_estimado_partida: String(row.datahora_estimado_partida ?? ''),
  };
}

export function sameFlight(a: FlightKey | undefined, b: FlightKey | undefined): boolean {
  return Boolean(a && b && String(a.cod_voo) === String(b.cod_voo)
    && a.datahora_estimado_partida === b.datahora_estimado_partida);
}
