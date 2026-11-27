import { useState, type FormEvent } from 'react';
import { errorMessage, runQuery, type Row } from '../api';
import { ErrorMessage, EmptyState } from '../components/Feedback';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatDateTime } from '../format';
import type { PageProps } from '../navigation';

type Passenger = Row & {
  cod_passageiro?: number | string;
  nome?: string;
  nacionalidade?: string;
  voos?: unknown;
};

type PassengerFlight = {
  cod_voo?: number | string;
  datahora_estimado_partida?: string;
  assento?: string;
  status?: string;
};

const FIELD_LABELS: Record<string, string> = {
  cod_passageiro: 'Código',
  nome: 'Nome',
  cpf: 'CPF',
  nacionalidade: 'Nacionalidade',
  data_nascimento: 'Data de nascimento',
};

function fieldValue(key: string, value: unknown): string {
  if (value == null || value === '') return '—';
  if (key === 'data_nascimento') return formatDate(value);
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function passengerFlights(passenger: Passenger): PassengerFlight[] {
  return Array.isArray(passenger.voos)
    ? passenger.voos.filter((flight): flight is PassengerFlight => typeof flight === 'object' && flight !== null)
    : [];
}

function PassengerProfile({ passenger, onBack }: { passenger: Passenger; onBack: () => void }) {
  const flights = passengerFlights(passenger);
  return <div className="passenger-profile">
    <button className="back-button" onClick={onBack}>← Voltar para resultados</button>
    <section className="profile-hero">
      <div className="profile-avatar">◉</div>
      <div><p className="eyebrow">PERFIL DO PASSAGEIRO</p><h2>{String(passenger.nome || 'Passageiro')}</h2><p className="muted">Código {String(passenger.cod_passageiro ?? '—')}</p></div>
    </section>
    <section className="profile-info">
      <h3>Dados pessoais</h3>
      <div className="profile-fields">
        {Object.entries(passenger).filter(([key]) => key !== 'voos').map(([key, value]) => (
          <div className="profile-field" key={key}><span>{FIELD_LABELS[key] ?? key}</span><strong>{fieldValue(key, value)}</strong></div>
        ))}
      </div>
    </section>
    <section className="profile-info">
      <div className="profile-section-heading"><div><h3>Voos do passageiro</h3><p>{flights.length} voo{flights.length === 1 ? '' : 's'} associado{flights.length === 1 ? '' : 's'}</p></div></div>
      {flights.length > 0
        ? <div className="flight-table-wrap"><table className="flight-table"><thead><tr><th>Voo</th><th>Data do voo</th><th>Assento</th><th>Status</th></tr></thead><tbody>{flights.map((flight, index) => <tr key={`${String(flight.cod_voo)}-${index}`}><td>{String(flight.cod_voo ?? '—')}</td><td>{formatDateTime(flight.datahora_estimado_partida)}</td><td>{String(flight.assento ?? '—')}</td><td><StatusBadge status={flight.status} /></td></tr>)}</tbody></table></div>
        : <EmptyState>Este passageiro não possui voos associados.</EmptyState>}
    </section>
  </div>;
}

export default function Passengers(_props: PageProps) {
  const [passengerCode, setPassengerCode] = useState('');
  const [passengerName, setPassengerName] = useState('');
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [selectedPassenger, setSelectedPassenger] = useState<Passenger | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setPassengers([]);
    setSelectedPassenger(null);
    setHasSearched(true);
    try {
      const code = passengerCode.trim();
      const name = passengerName.trim();
      if (!code && !name) throw new Error('Informe o código ou o nome do passageiro.');
      setPassengers(await runQuery<Passenger>('findPassenger', [code, `%${name}%`]));
    } catch (requestError) {
      setError(errorMessage(requestError, 'Não foi possível completar a consulta.'));
    } finally {
      setLoading(false);
    }
  }

  async function selectPassenger(passenger: Passenger) {
    const code = passenger.cod_passageiro;
    if (code == null) {
      setError('O resultado não possui código de passageiro.');
      return;
    }
    setLoadingDetails(true);
    setError('');
    try {
      const details = await runQuery<Passenger>('getPassengerInfo', [`%${String(passenger.nome || '')}%`, String(code)]);
      setSelectedPassenger(details[0] ?? null);
      if (details.length === 0) setError('Não foi possível encontrar os detalhes desse passageiro.');
    } catch (requestError) {
      setError(errorMessage(requestError, 'Não foi possível carregar os detalhes.'));
    } finally {
      setLoadingDetails(false);
    }
  }

  if (selectedPassenger) {
    return <PassengerProfile passenger={selectedPassenger} onBack={() => setSelectedPassenger(null)} />;
  }

  return <section className="panel feature-view">
    <div className="panel-heading"><div><h2>Passageiros</h2><p>Pesquise por nome ou código e selecione um passageiro para ver todos os dados.</p></div><span className="endpoint">findPassenger</span></div>
    <form onSubmit={submit}>
      <div className="form-grid">
        <label>Código do passageiro<input value={passengerCode} onChange={(event) => setPassengerCode(event.target.value)} /></label>
        <label>Nome do passageiro<input value={passengerName} onChange={(event) => setPassengerName(event.target.value)} /></label>
      </div>
      <div className="form-footer"><span className="selected-hint"><span className="icon" aria-hidden="true">◉</span> Preencha um ou ambos os campos <small>· A busca considera código ou nome</small></span><button className="primary-button" disabled={loading}>{loading ? 'Consultando…' : 'Buscar passageiros  →'}</button></div>
    </form>
    <ErrorMessage message={error} />
    {passengers.length > 0 && <div className="passenger-results">
      <div className="results-heading"><div><b>Passageiros encontrados</b><small>{passengers.length} resultado{passengers.length === 1 ? '' : 's'}</small></div><span className="endpoint">getPassengerInfo</span></div>
      {passengers.map((passenger, index) => <button className="passenger-option" key={`${String(passenger.cod_passageiro)}-${index}`} onClick={() => selectPassenger(passenger)} disabled={loadingDetails}><span className="passenger-avatar">◉</span><span><b>{String(passenger.nome || 'Passageiro sem nome')}</b><small>Código {String(passenger.cod_passageiro ?? '—')} · {String(passenger.nacionalidade ?? 'Nacionalidade não informada')}</small></span><span className="arrow">{loadingDetails ? '…' : '→'}</span></button>)}
    </div>}
    {passengers.length === 0 && !loading && !error && <EmptyState>{hasSearched ? 'Nenhum passageiro encontrado.' : 'Digite um nome ou código para buscar passageiros.'}</EmptyState>}
  </section>;
}
