import { useState, type FormEvent } from 'react';
import { errorMessage, runQuery } from '../api';
import DataTable, { type Column } from '../components/DataTable';
import { EmptyState, ErrorMessage, Loading, SuccessMessage } from '../components/Feedback';
import Receipt, { type BaggageReceipt } from '../components/Receipt';
import StatusBadge from '../components/StatusBadge';
import { formatCpf, formatDate, formatShortDateTime, formatWeight } from '../format';
import { useQuery } from '../hooks';
import { flightKey, type Navigate, type PageProps } from '../navigation';
import RegisterPassengerDialog from './RegisterPassengerDialog';
import PassengerFlightDialog from './PassengerFlightDialog';

type PassengerSummary = {
  cod_passageiro: number;
  nome: string;
  cpf: string;
  nacionalidade: string;
  data_nascimento: string;
};

type Baggage = { etiqueta: string; peso: number; status: string };

type PassengerFlight = {
  cod_voo: number;
  datahora_estimado_partida: string;
  datahora_estimado_chegada: string;
  origem: string;
  destino: string;
  assento: string | null;
  status: string;
  datahora_checkin: string | null;
  status_voo: string | null;
  bagagens: Baggage[];
};

type PassengerProfileRow = PassengerSummary & { voos: PassengerFlight[] };

function PassengerProfile({
  code,
  navigate,
  onBack,
  operationDate,
}: {
  code: number | string;
  navigate: Navigate;
  onBack: () => void;
  operationDate: string;
}) {
  const profile = useQuery<PassengerProfileRow>('getPassengerInfo', [String(code)]);
  const passenger = profile.data[0];
  const flights = Array.isArray(passenger?.voos) ? passenger.voos : [];
  const [receipt, setReceipt] = useState<BaggageReceipt | null>(null);
  const [receiptError, setReceiptError] = useState('');
  const [addFlightOpen, setAddFlightOpen] = useState(false);
  const [addFlightSuccess, setAddFlightSuccess] = useState('');

  async function openReceipt(tag: string) {
    setReceiptError('');
    try {
      const [found] = await runQuery<BaggageReceipt>('getBaggageReceipt', [tag]);
      if (found) setReceipt(found);
      else setReceiptError(`Comprovante da bagagem ${tag} não encontrado.`);
    } catch (requestError) {
      setReceiptError(errorMessage(requestError, 'Não foi possível carregar o comprovante.'));
    }
  }

  const columns: Column<PassengerFlight>[] = [
    { key: 'cod_voo', header: 'Voo', render: (flight) => <b>{flight.cod_voo}</b> },
    { key: 'rota', header: 'Rota', render: (flight) => `${flight.origem} → ${flight.destino}` },
    { key: 'partida', header: 'Partida prevista', render: (flight) => formatShortDateTime(flight.datahora_estimado_partida) },
    { key: 'status_voo', header: 'Status do voo', render: (flight) => <StatusBadge status={flight.status_voo} /> },
    { key: 'assento', header: 'Assento' },
    { key: 'status', header: 'Reserva', render: (flight) => <StatusBadge status={flight.status} /> },
    { key: 'checkin', header: 'Check-in', render: (flight) => formatShortDateTime(flight.datahora_checkin) },
    {
      key: 'bagagens',
      header: 'Bagagens',
      render: (flight) => (flight.bagagens.length === 0 ? '—' : (
        <span className="tag-list">
          {flight.bagagens.map((bag) => (
            <button
              type="button"
              key={bag.etiqueta}
              className="tag clickable-tag"
              title="Ver comprovante"
              onClick={(event) => { event.stopPropagation(); openReceipt(bag.etiqueta); }}
            >
              {bag.etiqueta} <small>{formatWeight(bag.peso)}</small> <StatusBadge status={bag.status} />
            </button>
          ))}
        </span>
      )),
    },
  ];

  return <div className="passenger-profile">
    <button className="back-button" onClick={onBack}>← Voltar para a busca</button>
    <ErrorMessage message={profile.error} />
    {!passenger && profile.loading && <Loading />}
    {!passenger && !profile.loading && !profile.error && <EmptyState>Passageiro não encontrado.</EmptyState>}
    {passenger && <>
      <section className="profile-hero">
        <div className="profile-avatar">◉</div>
        <div><p className="eyebrow">PERFIL DO PASSAGEIRO</p><h2>{passenger.nome}</h2><p className="muted">Código {passenger.cod_passageiro}</p></div>
        <button type="button" className="primary-button" onClick={() => setAddFlightOpen(true)}>＋ Adicionar a voo</button>
      </section>
      <section className="profile-info">
        <h3>Dados pessoais</h3>
        <div className="profile-fields">
          <div className="profile-field"><span>CPF</span><strong>{formatCpf(passenger.cpf)}</strong></div>
          <div className="profile-field"><span>Data de nascimento</span><strong>{formatDate(passenger.data_nascimento)}</strong></div>
          <div className="profile-field"><span>Nacionalidade</span><strong>{passenger.nacionalidade}</strong></div>
        </div>
      </section>
      <section className="profile-info">
        <ErrorMessage message={receiptError} />
        {addFlightSuccess && <SuccessMessage>{addFlightSuccess}</SuccessMessage>}
        <div className="profile-section-heading"><div><h3>Histórico de voos</h3><p>{flights.length} voo{flights.length === 1 ? '' : 's'} · clique num voo para abrir o detalhe</p></div><span className="endpoint">getPassengerInfo</span></div>
        <DataTable
          columns={columns}
          rows={flights}
          rowKey={(flight) => `${flight.cod_voo}-${flight.datahora_estimado_partida}`}
          onRowClick={(flight) => navigate({ page: 'flights', flight: flightKey(flight) })}
          empty="Este passageiro não possui voos associados."
        />
      </section>
    </>}
    {receipt && <Receipt receipt={receipt} onClose={() => setReceipt(null)} />}
    {addFlightOpen && passenger && <PassengerFlightDialog
      passenger={passenger}
      operationDate={operationDate}
      onClose={() => setAddFlightOpen(false)}
      onAdded={(flight) => {
        setAddFlightOpen(false);
        setAddFlightSuccess(`Passageiro adicionado ao voo ${flight.cod_voo}.`);
        profile.reload();
      }}
    />}
  </div>;
}

export default function Passengers({ route, navigate, operationDate }: PageProps) {
  const [form, setForm] = useState({ codigo: '', nome: '', cpf: '' });
  const [passengers, setPassengers] = useState<PassengerSummary[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const codigo = form.codigo.trim();
    const nome = form.nome.trim();
    const cpf = form.cpf.trim();
    if (!codigo && !nome && !cpf) {
      setError('Informe o código, o nome ou o CPF do passageiro.');
      return;
    }
    setLoading(true);
    setError('');
    setHasSearched(true);
    try {
      setPassengers(await runQuery<PassengerSummary>('findPassenger', [codigo, nome, cpf]));
    } catch (requestError) {
      setPassengers([]);
      setError(errorMessage(requestError, 'Não foi possível completar a consulta.'));
    } finally {
      setLoading(false);
    }
  }

  if (route.passenger != null) {
    return <PassengerProfile code={route.passenger} navigate={navigate} operationDate={operationDate} onBack={() => navigate({ page: 'passengers' })} />;
  }

  return <section className="panel feature-view">
    <div className="panel-heading">
      <div><h2>Passageiros</h2><p>Pesquise por código, parte do nome ou CPF e selecione um passageiro para ver o perfil e o histórico de voos.</p></div>
      <button type="button" className="primary-button" onClick={() => setRegisterOpen(true)}>＋ Cadastrar passageiro</button>
    </div>
    <form onSubmit={submit}>
      <div className="form-grid three-columns">
        <label>Código do passageiro<input value={form.codigo} onChange={(event) => setForm({ ...form, codigo: event.target.value })} inputMode="numeric" /></label>
        <label>Nome do passageiro<input value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} /></label>
        <label>CPF<input value={form.cpf} onChange={(event) => setForm({ ...form, cpf: event.target.value })} placeholder="000.000.000-00" inputMode="numeric" /></label>
      </div>
      <div className="form-footer"><span className="selected-hint"><span className="icon" aria-hidden="true">◉</span> Preencha um ou mais campos <small>· basta um deles corresponder</small></span><button className="primary-button" disabled={loading}>{loading ? 'Consultando…' : 'Buscar passageiros  →'}</button></div>
    </form>
    <ErrorMessage message={error} />
    {passengers.length > 0 && <div className="passenger-results">
      <div className="results-heading"><div><b>Passageiros encontrados</b><small>{passengers.length} resultado{passengers.length === 1 ? '' : 's'}</small></div></div>
      {passengers.map((passenger) => (
        <button className="passenger-option" key={passenger.cod_passageiro} onClick={() => navigate({ page: 'passengers', passenger: passenger.cod_passageiro })}>
          <span className="passenger-avatar">◉</span>
          <span><b>{passenger.nome}</b><small>Código {passenger.cod_passageiro} · CPF {formatCpf(passenger.cpf)} · {passenger.nacionalidade}</small></span>
          <span className="arrow">→</span>
        </button>
      ))}
    </div>}
    {passengers.length === 0 && !loading && !error && <EmptyState>{hasSearched ? 'Nenhum passageiro encontrado.' : 'Digite um código, nome ou CPF para buscar passageiros.'}</EmptyState>}
    {registerOpen && <RegisterPassengerDialog
      onClose={() => setRegisterOpen(false)}
      onRegistered={(passenger) => {
        setRegisterOpen(false);
        setPassengers([passenger]);
        setHasSearched(true);
        setError('');
        navigate({ page: 'passengers', passenger: passenger.cod_passageiro });
      }}
    />}
  </section>;
}
