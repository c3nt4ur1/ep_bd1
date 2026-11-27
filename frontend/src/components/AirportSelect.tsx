import type { Airport } from '../types';

type AirportSelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  airports: Airport[];
  emptyLabel?: string;
  required?: boolean;
};

export default function AirportSelect({ label, value, onChange, airports, emptyLabel = 'Todos', required = false }: AirportSelectProps) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} required={required}>
        <option value="">{emptyLabel}</option>
        {airports.map((airport) => (
          <option key={airport.cod_icao} value={airport.cod_icao}>
            {airport.cod_icao} — {airport.cidade}
          </option>
        ))}
      </select>
    </label>
  );
}
