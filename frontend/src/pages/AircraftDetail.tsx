import { useState, type FormEvent, type ReactNode } from 'react';
import { EmptyState, ErrorMessage, Loading, SuccessMessage } from '../components/Feedback';
import StatusBadge from '../components/StatusBadge';
import {
  formatDateTime, formatNumber, formatShortDateTime, fromDateTimeInput,
} from '../format';
import { useQuery } from '../hooks';
import { flightKey, type Navigate } from '../navigation';
import type { AircraftAvailability, AircraftEvent, AircraftInfo } from '../types';
import AircraftActions from './AircraftActions';

type AircraftDetailProps = {
  code: number | string;
  navigate: Navigate;
  operationDate: string;
  onBack: () => void;
};

const EVENT_ICONS: Record<AircraftEvent['tipo'], string> = { voo: '✈', manutencao: '⚙', status: '◉' };
const EVENT_TITLES: Record<AircraftEvent['tipo'], string> = { voo: 'Voo', manutencao: 'Manutenção', status: 'Status' };

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="fact"><span>{label}</span><strong>{children}</strong></div>;
}

export function AvailabilityBadge({ available }: { available: boolean }) {
  return <span className={`badge ${available ? 'tone-success' : 'tone-danger'}`}>{available ? 'Disponível' : 'Indisponível'}</span>;
}

function EventList({ events, navigate, empty }: { events: AircraftEvent[]; navigate: Navigate; empty: string }) {
  if (events.length === 0) return <EmptyState>{empty}</EmptyState>;
  return <ol className="event-list">
    {events.map((event, index) => {
      const open = event.tipo === 'voo' && event.cod_voo != null && event.datahora_estimado_partida
        ? () => navigate({ page: 'flights', flight: flightKey(event) })
        : undefined;
      return <li key={`${event.tipo}-${event.inicio}-${index}`} className={open ? 'clickable' : undefined} onClick={open}>
        <span className={`event-icon ${event.tipo}`}>{EVENT_ICONS[event.tipo]}</span>
        <div>
          <b>{EVENT_TITLES[event.tipo]}: {event.tipo === 'status' ? <StatusBadge status={event.descricao} /> : event.descricao}</b>
          <small>{formatShortDateTime(event.inicio)}{event.fim ? ` → ${formatShortDateTime(event.fim)}` : event.tipo === 'manutencao' ? ' → em aberto' : ''}</small>
        </div>
        {event.tipo !== 'status' && <StatusBadge status={event.situacao} />}
      </li>;
    })}
  </ol>;
}

function AvailabilityCheck({ code, operationDate, navigate }: { code: number | string; operationDate: string; navigate: Navigate }) {
  const [form, setForm] = useState({ inicio: `${operationDate}T00:00`, fim: `${operationDate}T23:59` });
  const [applied, setApplied] = useState<{ inicio: string; fim: string } | null>(null);
  const [formError, setFormError] = useState('');
  const result = useQuery<AircraftAvailability>(
    applied ? 'getAircraftAvailability' : null,
    applied ? [String(code), fromDateTimeInput(applied.inicio), fromDateTimeInput(applied.fim)] : [],
  );
  const row = result.data[0];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.inicio || !form.fim || form.fim <= form.inicio) {
      setFormError('Informe um período em que o fim seja posterior ao início.');
      return;
    }
    setFormError('');
    setApplied({ ...form });
  }

  return <section className="panel">
    <div className="panel-heading"><div><h2>Verificar disponibilidade</h2><p>Status atual, voos e manutenções que se sobrepõem ao período.</p></div><span className="endpoint">getAircraftAvailability</span></div>
    <form onSubmit={submit}>
      <div className="form-grid">
        <label>Início<input type="datetime-local" value={form.inicio} onChange={(event) => setForm({ ...form, inicio: event.target.value })} required /></label>
        <label>Fim<input type="datetime-local" value={form.fim} onChange={(event) => setForm({ ...form, fim: event.target.value })} required /></label>
      </div>
      <div className="form-footer"><span /><button className="primary-button" disabled={result.loading}>{result.loading ? 'Verificando…' : 'Verificar  →'}</button></div>
    </form>
    <ErrorMessage message={formError || result.error} />
    {row && <div className="availability-result">
      <AvailabilityBadge available={row.disponivel} />
      <ul>
        <li>Status atual: <StatusBadge status={row.status_atual} /></li>
        <li>Manutenção no período: <b>{row.manutencao_no_periodo ? 'sim' : 'não'}</b></li>
        <li>Voos no período: <b>{row.voos_no_periodo}</b></li>
      </ul>
      {row.voos.length > 0 && <div className="tag-list">
        {row.voos.map((flight) => (
          <button type="button" key={`${flight.cod_voo}-${flight.datahora_estimado_partida}`} className="tag clickable-tag" onClick={() => navigate({ page: 'flights', flight: flightKey(flight) })}>
            Voo {flight.cod_voo} · {flight.origem} → {flight.destino} · {formatShortDateTime(flight.datahora_estimado_partida)}
          </button>
        ))}
      </div>}
    </div>}
  </section>;
}

export default function AircraftDetail({ code, navigate, operationDate, onBack }: AircraftDetailProps) {
  const header = useQuery<AircraftInfo>('getAircraft', [String(code)]);
  const history = useQuery<AircraftEvent>('getAircraftHistory', [String(code), '', '']);
  const aircraft = header.data[0];
  const [notice, setNotice] = useState('');
  const planned = history.data.filter((event) => event.planejado);
  const past = history.data.filter((event) => !event.planejado).reverse();

  return <div className="detail-page">
    <button className="back-button" onClick={onBack}>← Voltar para a frota</button>
    <ErrorMessage message={header.error} />
    {!aircraft && header.loading && <Loading />}
    {!aircraft && !header.loading && !header.error && <EmptyState>Aeronave não encontrada.</EmptyState>}
    {aircraft && <>
      <section className="detail-hero">
        <div>
          <p className="eyebrow">AERONAVE {aircraft.cod_aeronave}</p>
          <h2>{aircraft.fabricante} {aircraft.modelo}</h2>
          <p className="muted">{aircraft.observacoes ?? 'Sem observações.'}</p>
        </div>
        <div className="hero-status">
          <StatusBadge status={aircraft.status_atual} />
          {aircraft.datahora_status && <small>desde {formatDateTime(aircraft.datahora_status)}</small>}
        </div>
      </section>
      <section className="facts-grid">
        <Fact label="Ano de fabricação">{aircraft.ano_fabricacao}</Fact>
        <Fact label="Assentos">{aircraft.qtd_assentos}</Fact>
        <Fact label="Capacidade de carga">{formatNumber(aircraft.capacidade_carga)} kg</Fact>
        <Fact label="Autonomia">{formatNumber(aircraft.autonomia_km)} km</Fact>
        <Fact label="Manutenção em aberto">
          {aircraft.cod_manutencao_aberta == null ? 'Nenhuma' : `${aircraft.tipo_manutencao_aberta} desde ${formatShortDateTime(aircraft.inicio_manutencao_aberta)}`}
        </Fact>
      </section>

      <AircraftActions
        aircraft={aircraft}
        navigate={navigate}
        onChanged={(message) => {
          setNotice(message);
          header.reload();
          history.reload();
        }}
      />
      {notice && <SuccessMessage>{notice}</SuccessMessage>}

      <AvailabilityCheck code={code} operationDate={operationDate} navigate={navigate} />

      <div className="detail-grid even">
        <section className="panel">
          <div className="panel-heading"><div><h2>Planejamento</h2><p>Voos e manutenções futuros</p></div><span className="endpoint">getAircraftHistory</span></div>
          <ErrorMessage message={history.error} />
          {history.loading && history.data.length === 0 ? <Loading /> : <EventList events={planned} navigate={navigate} empty="Nada planejado para esta aeronave." />}
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h2>Histórico</h2><p>Voos, manutenções e mudanças de status, do mais recente ao mais antigo</p></div></div>
          {history.loading && history.data.length === 0 ? <Loading /> : <EventList events={past} navigate={navigate} empty="Sem histórico registrado." />}
        </section>
      </div>
    </>}
  </div>;
}
