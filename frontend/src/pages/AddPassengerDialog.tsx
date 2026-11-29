import { useState, type KeyboardEvent } from 'react';
import { errorMessage, runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import { ErrorMessage } from '../components/Feedback';
import { formatCpf } from '../format';
import type { FlightKey } from '../navigation';
import { useQuery } from '../hooks';
import SeatMap, { type Seat } from '../components/SeatMap';

type PassengerSummary = {
  cod_passageiro: number;
  nome: string;
  cpf: string;
  nacionalidade: string;
};

type AddedPassenger = {
  cod_passageiro: number;
  nome: string;
  status: string;
};

type AddPassengerDialogProps = {
  flight: FlightKey;
  onAdded: (passenger: AddedPassenger) => void;
  onClose: () => void;
};

export default function AddPassengerDialog({ flight, onAdded, onClose }: AddPassengerDialogProps) {
  const [form, setForm] = useState({ codigo: '', nome: '', cpf: '' });
  const [passengers, setPassengers] = useState<PassengerSummary[]>([]);
  const [selected, setSelected] = useState<PassengerSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [seat, setSeat] = useState('');
  const seats = useQuery<Seat>('getFlightSeatMap', [flight.cod_voo, flight.datahora_estimado_partida]);

  async function search() {
    const codigo = form.codigo.trim();
    const nome = form.nome.trim();
    const cpf = form.cpf.trim();
    if (!codigo && !nome && !cpf) {
      setSearchError('Informe o código, o nome ou o CPF do passageiro.');
      return;
    }

    setLoading(true);
    setSearchError('');
    setSelected(null);
    setHasSearched(true);
    try {
      setPassengers(await runQuery<PassengerSummary>('findPassenger', [codigo, nome, cpf]));
    } catch (requestError) {
      setPassengers([]);
      setSearchError(errorMessage(requestError, 'Não foi possível buscar passageiros.'));
    } finally {
      setLoading(false);
    }
  }

  function searchOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void search();
    }
  }

  async function addSelected() {
    if (!selected) return;
    const [added] = await runQuery<AddedPassenger>('addPassengerToFlightWithSeat', [
      selected.cod_passageiro,
      flight.cod_voo,
      flight.datahora_estimado_partida,
      seat.trim(),
    ]);
    if (!added) throw new Error('A API não retornou o passageiro adicionado.');
    onAdded(added);
  }

  return <ConfirmDialog
    title="Adicionar passageiro ao voo"
    confirmLabel="Confirmar inclusão"
    onConfirm={addSelected}
    onClose={onClose}
    disabled={!selected || loading}
    wide
  >
    <p>Busque um passageiro cadastrado e selecione-o para criar a reserva. O assento será definido no check-in.</p>
    <div className="form-grid three-columns">
      <label>Código do passageiro<input value={form.codigo} onChange={(event) => setForm({ ...form, codigo: event.target.value })} onKeyDown={searchOnEnter} inputMode="numeric" /></label>
      <label>Nome do passageiro<input value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} onKeyDown={searchOnEnter} /></label>
      <label>CPF<input value={form.cpf} onChange={(event) => setForm({ ...form, cpf: event.target.value })} onKeyDown={searchOnEnter} placeholder="000.000.000-00" inputMode="numeric" /></label>
    </div>
    <div className="form-footer">
      <span className="selected-hint">Preencha ao menos um campo para buscar.</span>
      <button type="button" className="secondary-button" onClick={() => void search()} disabled={loading}>
        {loading ? 'Buscando…' : 'Buscar passageiros'}
      </button>
    </div>
    <ErrorMessage message={searchError} />
    {passengers.length > 0 && <div className="passenger-results">
      <div className="results-heading"><div><b>Passageiros encontrados</b><small>{passengers.length} resultado{passengers.length === 1 ? '' : 's'}</small></div></div>
      {passengers.map((passenger) => (
        <button
          type="button"
          className="passenger-option"
          key={passenger.cod_passageiro}
          aria-pressed={selected?.cod_passageiro === passenger.cod_passageiro}
          onClick={() => setSelected(passenger)}
        >
          <span className="passenger-avatar">◉</span>
          <span><b>{passenger.nome}</b><small>Código {passenger.cod_passageiro} · CPF {formatCpf(passenger.cpf)} · {passenger.nacionalidade}</small></span>
          <span className="arrow">{selected?.cod_passageiro === passenger.cod_passageiro ? '✓' : 'Selecionar'}</span>
        </button>
      ))}
    </div>}
    {selected && <p className="selected-hint">Selecionado: <b>{selected.nome}</b> · confirme para adicionar ao voo.</p>}
    {selected && <>
      <div className="form-grid">
        <label>Assento <span>(opcional, ex.: 08A)</span>
          <input value={seat} onChange={(event) => setSeat(event.target.value)} placeholder="Automático" maxLength={4} />
        </label>
      </div>
      <SeatMap seats={seats.data} selected={seat.trim().toUpperCase()} onSelect={setSeat} />
      {seats.error && <ErrorMessage message={seats.error} />}
    </>}
    {!loading && passengers.length === 0 && !searchError && (
      <p className="empty-result">{hasSearched ? 'Nenhum passageiro encontrado.' : 'Busque por código, nome ou CPF para selecionar um passageiro.'}</p>
    )}
  </ConfirmDialog>;
}
