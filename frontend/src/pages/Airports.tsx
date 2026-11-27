import { useEffect, useState, type FormEvent } from 'react';
import AirportSelect from '../components/AirportSelect';
import DataTable, { type Column } from '../components/DataTable';
import { ErrorMessage } from '../components/Feedback';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatTime } from '../format';
import { useQuery } from '../hooks';
import { flightKey, type PageProps } from '../navigation';
import type { Airport } from '../types';

type Movement = {
  tipo: 'partida' | 'chegada';
  cod_voo: number;
  datahora_estimado_partida: string;
  horario_previsto: string;
  horario_real: string | null;
  outro_aeroporto: string;
  cidade_outro_aeroporto: string;
  cod_aeronave: number;
  status_atual: string | null;
};

function columns(kind: Movement['tipo']): Column<Movement>[] {
  return [
    { key: 'horario_previsto', header: kind === 'partida' ? 'Partida prevista' : 'Chegada prevista', render: (movement) => <b>{formatTime(movement.horario_previsto)}</b> },
    { key: 'horario_real', header: 'Real', render: (movement) => formatTime(movement.horario_real) },
    { key: 'cod_voo', header: 'Voo' },
    {
      key: 'outro_aeroporto',
      header: kind === 'partida' ? 'Destino' : 'Origem',
      render: (movement) => <>{movement.outro_aeroporto}<small className="cell-note">{movement.cidade_outro_aeroporto}</small></>,
    },
    { key: 'cod_aeronave', header: 'Aeronave' },
    { key: 'status_atual', header: 'Status', render: (movement) => <StatusBadge status={movement.status_atual} /> },
  ];
}

export default function Airports({ navigate, operationDate }: PageProps) {
  const airports = useQuery<Airport>('listAirports');
  const [form, setForm] = useState({ icao: '', data: operationDate });
  const [applied, setApplied] = useState<{ icao: string; data: string } | null>(null);
  const [formError, setFormError] = useState('');
  const movements = useQuery<Movement>(applied ? 'getAirportMovements' : null, applied ? [applied.icao, applied.data] : []);

  useEffect(() => {
    setForm((current) => ({ ...current, data: operationDate }));
    setApplied((current) => (current ? { ...current, data: operationDate } : current));
  }, [operationDate]);

  const airport = airports.data.find((item) => item.cod_icao === applied?.icao);
  const departures = movements.data.filter((movement) => movement.tipo === 'partida');
  const arrivals = movements.data.filter((movement) => movement.tipo === 'chegada');
  const openFlight = (movement: Movement) => navigate({ page: 'flights', flight: flightKey(movement) });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.icao || !form.data) {
      setFormError('Escolha o aeroporto e a data.');
      return;
    }
    if (!airports.data.some((item) => item.cod_icao === form.icao)) {
      setFormError('Aeroporto não encontrado.');
      return;
    }
    setFormError('');
    if (applied && applied.icao === form.icao && applied.data === form.data) movements.reload();
    else setApplied({ ...form });
  }

  return <>
    <section className="panel feature-view">
      <div className="panel-heading">
        <div><h2>Painel do aeroporto</h2><p>Partidas e chegadas previstas para o aeroporto na data escolhida.</p></div>
        <span className="endpoint">getAirportMovements</span>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <AirportSelect label="Aeroporto" value={form.icao} onChange={(icao) => setForm({ ...form, icao })} airports={airports.data} emptyLabel="Selecione…" required />
          <label>Data<input type="date" value={form.data} onChange={(event) => setForm({ ...form, data: event.target.value })} required /></label>
        </div>
        <div className="form-footer">
          <span className="selected-hint">{airport ? <><b>{airport.nome}</b> <small>· {airport.cidade}, {airport.pais}</small></> : 'Escolha um aeroporto cadastrado.'}</span>
          <button className="primary-button" disabled={movements.loading || airports.loading}>{movements.loading ? 'Consultando…' : 'Ver movimentação  →'}</button>
        </div>
      </form>
      <ErrorMessage message={formError || airports.error || movements.error} />
    </section>

    {applied && <section className="movement-columns">
      <article className="panel">
        <div className="panel-heading"><div><h2>Partidas</h2><p>{departures.length} voo{departures.length === 1 ? '' : 's'} saindo de {applied.icao} em {formatDate(applied.data)}</p></div></div>
        <DataTable columns={columns('partida')} rows={departures} rowKey={(movement) => `${movement.cod_voo}-${movement.datahora_estimado_partida}`} onRowClick={openFlight} loading={movements.loading} empty="Nenhuma partida prevista." />
      </article>
      <article className="panel">
        <div className="panel-heading"><div><h2>Chegadas</h2><p>{arrivals.length} voo{arrivals.length === 1 ? '' : 's'} chegando a {applied.icao} em {formatDate(applied.data)}</p></div></div>
        <DataTable columns={columns('chegada')} rows={arrivals} rowKey={(movement) => `${movement.cod_voo}-${movement.datahora_estimado_partida}`} onRowClick={openFlight} loading={movements.loading} empty="Nenhuma chegada prevista." />
      </article>
    </section>}
  </>;
}
