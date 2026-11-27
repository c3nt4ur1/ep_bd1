import { useEffect, useState, type FormEvent } from 'react';
import DataTable, { type Column } from '../components/DataTable';
import { ErrorMessage } from '../components/Feedback';
import StatusBadge from '../components/StatusBadge';
import { formatShortDateTime, fromDateTimeInput } from '../format';
import { useQuery } from '../hooks';
import type { PageProps } from '../navigation';
import type { AircraftAvailability } from '../types';
import AircraftDetail, { AvailabilityBadge } from './AircraftDetail';

type Period = { inicio: string; fim: string };

function dayPeriod(date: string): Period {
  return { inicio: `${date}T00:00`, fim: `${date}T23:59` };
}

const COLUMNS: Column<AircraftAvailability>[] = [
  { key: 'cod_aeronave', header: 'Aeronave', render: (aircraft) => <b>{aircraft.cod_aeronave}</b> },
  { key: 'modelo', header: 'Modelo', render: (aircraft) => <>{aircraft.modelo}<small className="cell-note">{aircraft.qtd_assentos} assentos</small></> },
  { key: 'status_atual', header: 'Status atual', render: (aircraft) => <StatusBadge status={aircraft.status_atual} /> },
  {
    key: 'voos_no_periodo',
    header: 'Voos no período',
    render: (aircraft) => (aircraft.voos.length === 0 ? '—' : aircraft.voos
      .map((flight) => `${flight.cod_voo} (${formatShortDateTime(flight.datahora_estimado_partida)})`).join(', ')),
  },
  { key: 'manutencao_no_periodo', header: 'Manutenção no período', render: (aircraft) => (aircraft.manutencao_no_periodo ? 'Sim' : 'Não') },
  { key: 'disponivel', header: 'Disponibilidade', render: (aircraft) => <AvailabilityBadge available={aircraft.disponivel} /> },
];

export default function Fleet({ route, navigate, operationDate }: PageProps) {
  const [form, setForm] = useState<Period>(() => dayPeriod(operationDate));
  const [applied, setApplied] = useState<Period>(() => dayPeriod(operationDate));
  const [formError, setFormError] = useState('');
  const fleet = useQuery<AircraftAvailability>(
    route.aircraft == null ? 'getAircraftAvailability' : null,
    ['', fromDateTimeInput(applied.inicio), fromDateTimeInput(applied.fim)],
  );

  useEffect(() => {
    setForm(dayPeriod(operationDate));
    setApplied(dayPeriod(operationDate));
  }, [operationDate]);

  if (route.aircraft != null) {
    return <AircraftDetail code={route.aircraft} navigate={navigate} operationDate={operationDate} onBack={() => navigate({ page: 'fleet' })} />;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.inicio || !form.fim || form.fim <= form.inicio) {
      setFormError('Informe um período em que o fim seja posterior ao início.');
      return;
    }
    setFormError('');
    if (form.inicio === applied.inicio && form.fim === applied.fim) fleet.reload();
    else setApplied({ ...form });
  }

  const available = fleet.data.filter((aircraft) => aircraft.disponivel).length;

  return <section className="panel feature-view">
    <div className="panel-heading">
      <div><h2>Frota</h2><p>Status atual e disponibilidade de cada aeronave no período (sem manutenção e sem voo não cancelado sobrepostos).</p></div>
      <span className="endpoint">getAircraftAvailability</span>
    </div>
    <form onSubmit={submit}>
      <div className="form-grid">
        <label>Início do período<input type="datetime-local" value={form.inicio} onChange={(event) => setForm({ ...form, inicio: event.target.value })} required /></label>
        <label>Fim do período<input type="datetime-local" value={form.fim} onChange={(event) => setForm({ ...form, fim: event.target.value })} required /></label>
      </div>
      <div className="form-footer">
        <span className="selected-hint">{fleet.loading ? 'Consultando…' : `${available} de ${fleet.data.length} aeronaves disponíveis no período`}</span>
        <button className="primary-button" disabled={fleet.loading}>Atualizar  →</button>
      </div>
    </form>
    <ErrorMessage message={formError || fleet.error} />
    <DataTable
      columns={COLUMNS}
      rows={fleet.data}
      rowKey={(aircraft) => String(aircraft.cod_aeronave)}
      onRowClick={(aircraft) => navigate({ page: 'fleet', aircraft: aircraft.cod_aeronave })}
      loading={fleet.loading}
      empty="Nenhuma aeronave cadastrada."
    />
  </section>;
}
