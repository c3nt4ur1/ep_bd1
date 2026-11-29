import { useEffect, useState, type FormEvent } from 'react';
import AirportSelect from '../components/AirportSelect';
import DataTable, { type Column } from '../components/DataTable';
import { ErrorMessage, SuccessMessage } from '../components/Feedback';
import StatusBadge from '../components/StatusBadge';
import { FLIGHT_STATUS, formatDateTime, formatMinutes, formatShortDateTime, formatTime } from '../format';
import { useQuery } from '../hooks';
import { flightKey, type PageProps } from '../navigation';
import CreateFlightDialog from './CreateFlightDialog';
import FlightDetail from './FlightDetail';
import type { Airport, FlightRow } from '../types';

type Filters = {
  data: string;
  origem: string;
  destino: string;
  aeroporto: string;
  status: string;
};

const EMPTY_FILTERS: Filters = { data: '', origem: '', destino: '', aeroporto: '', status: '' };

function hasFilter(filters: Filters): boolean {
  return Object.values(filters).some((value) => value.trim() !== '');
}

/** Real time next to the planned one, only when it is known. */
function plannedAndActual(planned: string, actual: string | null) {
  return <>
    {formatShortDateTime(planned)}
    {actual && <small className="cell-note">real {formatTime(actual)}</small>}
  </>;
}

export const FLIGHT_COLUMNS: Column<FlightRow>[] = [
  { key: 'cod_voo', header: 'Voo', render: (flight) => <b>{flight.cod_voo}</b> },
  {
    key: 'rota',
    header: 'Rota',
    render: (flight) => <>
      {flight.cod_aeroporto_origem} → {flight.cod_aeroporto_destino}
      <small className="cell-note">{flight.cidade_origem} → {flight.cidade_destino}</small>
    </>,
  },
  { key: 'partida', header: 'Partida prevista / real', render: (flight) => plannedAndActual(flight.datahora_estimado_partida, flight.datahora_partida) },
  { key: 'chegada', header: 'Chegada prevista / real', render: (flight) => plannedAndActual(flight.datahora_estimado_chegada, flight.datahora_chegada) },
  {
    key: 'aeronave',
    header: 'Aeronave',
    render: (flight) => <>{flight.cod_aeronave}<small className="cell-note">{flight.modelo_aeronave}</small></>,
  },
  { key: 'status_atual', header: 'Status', render: (flight) => <StatusBadge status={flight.status_atual} /> },
  {
    key: 'atraso_partida_min',
    header: 'Atraso',
    align: 'right',
    render: (flight) => (flight.atraso_partida_min == null ? '—' : formatMinutes(flight.atraso_partida_min)),
  },
];

type FlightListProps = {
  form: Filters;
  setForm: (filters: Filters) => void;
  applied: Filters;
  setApplied: (filters: Filters) => void;
  onSelect?: (flight: FlightRow) => void;
};

function FlightList({ form, setForm, applied, setApplied, onSelect }: FlightListProps) {
  const airports = useQuery<Airport>('listAirports');
  const flights = useQuery<FlightRow>(
    hasFilter(applied) ? 'searchFlights' : null,
    [applied.data, applied.origem, applied.destino, applied.aeroporto, applied.status],
  );
  const [formError, setFormError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [success, setSuccess] = useState('');

  function update(field: keyof Filters, value: string) {
    setForm({ ...form, [field]: value });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!hasFilter(form)) {
      setFormError('Informe ao menos um filtro: data, origem, destino, aeroporto ou status.');
      return;
    }
    setFormError('');
    if (JSON.stringify(form) === JSON.stringify(applied)) flights.reload();
    else setApplied(form);
  }

  return <section className="panel feature-view">
    <div className="panel-heading">
      <div><h2>Voos programados</h2><p>Consulte por data, rota (origem e destino), aeroporto ou status atual.</p></div>
      <div>
        <span className="endpoint">searchFlights</span>
        <button type="button" className="primary-button" onClick={() => setCreateOpen(true)}>＋ Criar voo</button>
      </div>
    </div>
    <form onSubmit={submit}>
      <div className="form-grid filters-grid">
        <label>Data da partida<input type="date" value={form.data} onChange={(event) => update('data', event.target.value)} /></label>
        <AirportSelect label="Origem" value={form.origem} onChange={(value) => update('origem', value)} airports={airports.data} />
        <AirportSelect label="Destino" value={form.destino} onChange={(value) => update('destino', value)} airports={airports.data} />
        <AirportSelect label="Aeroporto (origem ou destino)" value={form.aeroporto} onChange={(value) => update('aeroporto', value)} airports={airports.data} />
        <label>
          Status atual
          <select value={form.status} onChange={(event) => update('status', event.target.value)}>
            <option value="">Todos</option>
            {Object.entries(FLIGHT_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="form-footer">
        <button type="button" className="text-button" onClick={() => setForm(EMPTY_FILTERS)}>Limpar filtros</button>
        <button className="primary-button" disabled={flights.loading}>{flights.loading ? 'Consultando…' : 'Buscar voos  →'}</button>
      </div>
    </form>
    <ErrorMessage message={formError || flights.error || airports.error} />
    {success && <SuccessMessage>{success}</SuccessMessage>}
    {hasFilter(applied) && <>
      <p className="result-count">
        {flights.loading ? 'Consultando…' : `${flights.data.length} voo${flights.data.length === 1 ? '' : 's'} encontrado${flights.data.length === 1 ? '' : 's'}`}
        {applied.data && ` · partida em ${formatDateTime(applied.data)}`}
      </p>
      <DataTable
        columns={FLIGHT_COLUMNS}
        rows={flights.data}
        rowKey={(flight) => `${flight.cod_voo}-${flight.datahora_estimado_partida}`}
        onRowClick={onSelect}
        loading={flights.loading}
        empty="Nenhum voo encontrado para os filtros informados."
      />
    </>}
    {createOpen && <CreateFlightDialog
      airports={airports.data}
      airportsLoading={airports.loading}
      airportsError={airports.error}
      onClose={() => setCreateOpen(false)}
      onCreated={(flight) => {
        const filters = { ...EMPTY_FILTERS, data: flight.datahora_estimado_partida.slice(0, 10) };
        setForm(filters);
        setApplied(filters);
        setFormError('');
        setSuccess(`Voo ${flight.cod_voo} criado e programado.`);
        setCreateOpen(false);
      }}
    />}
  </section>;
}

export default function Flights({ route, navigate, operationDate }: PageProps) {
  const [form, setForm] = useState<Filters>({ ...EMPTY_FILTERS, data: operationDate });
  const [applied, setApplied] = useState<Filters>({ ...EMPTY_FILTERS, data: operationDate });

  useEffect(() => {
    setForm((current) => ({ ...current, data: operationDate }));
    setApplied((current) => ({ ...current, data: operationDate }));
  }, [operationDate]);

  if (route.flight) {
    return <FlightDetail flight={route.flight} navigate={navigate} onBack={() => navigate({ page: 'flights' })} />;
  }
  return <FlightList
    form={form}
    setForm={setForm}
    applied={applied}
    setApplied={setApplied}
    onSelect={(flight) => navigate({ page: 'flights', flight: flightKey(flight) })}
  />;
}
