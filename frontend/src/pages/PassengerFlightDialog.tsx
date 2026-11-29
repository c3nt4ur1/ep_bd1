import { useState } from 'react';
import { runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import { ErrorMessage, Loading } from '../components/Feedback';
import StatusBadge from '../components/StatusBadge';
import { formatShortDateTime } from '../format';
import type { FlightRow } from '../types';
import { useQuery } from '../hooks';
import SeatMap, { type Seat } from '../components/SeatMap';

type PassengerFlightDialogProps = {
  passenger: { cod_passageiro: number; nome: string };
  operationDate: string;
  onAdded: (flight: FlightRow) => void;
  onClose: () => void;
};

export default function PassengerFlightDialog({
  passenger,
  operationDate,
  onAdded,
  onClose,
}: PassengerFlightDialogProps) {
  const [date, setDate] = useState(operationDate);
  const [status, setStatus] = useState('programado');
  const [flights, setFlights] = useState<FlightRow[]>([]);
  const [selected, setSelected] = useState<FlightRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [seat, setSeat] = useState('');
  const seats = useQuery<Seat>(
    selected ? 'getFlightSeatMap' : null,
    selected ? [selected.cod_voo, selected.datahora_estimado_partida] : [],
  );

  async function searchFlights() {
    setLoading(true);
    setError('');
    setSelected(null);
    setSearched(true);
    try {
      setFlights(await runQuery<FlightRow>('searchFlights', [
        date,
        '',
        '',
        '',
        status,
      ]));
    } catch (requestError) {
      setFlights([]);
      setError(requestError instanceof Error ? requestError.message : 'Não foi possível buscar voos.');
    } finally {
      setLoading(false);
    }
  }

  async function addPassenger() {
    if (!selected) return;
    await runQuery('addPassengerToFlightWithSeat', [
      passenger.cod_passageiro,
      selected.cod_voo,
      selected.datahora_estimado_partida,
      seat.trim(),
    ]);
    onAdded(selected);
  }

  return <ConfirmDialog
    title={`Adicionar ${passenger.nome} a um voo`}
    confirmLabel="Confirmar inclusão"
    onConfirm={addPassenger}
    onClose={onClose}
    disabled={!selected || loading}
    wide
  >
    <p>Busque um voo programado ou atrasado e selecione-o para criar a reserva.</p>
    <div className="form-grid">
      <label>Data da partida
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </label>
      <label>Status
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="programado">Programado</option>
          <option value="atrasado">Atrasado</option>
        </select>
      </label>
    </div>
    <div className="form-footer">
      <span className="selected-hint">Escolha a data e o status para localizar o voo.</span>
      <button type="button" className="secondary-button" onClick={() => void searchFlights()} disabled={loading || !date}>
        {loading ? 'Buscando…' : 'Buscar voos'}
      </button>
    </div>
    <ErrorMessage message={error} />
    {loading && <Loading label="Buscando voos…" />}
    {!loading && flights.length > 0 && <div className="passenger-results">
      <div className="results-heading"><div><b>Voos encontrados</b><small>{flights.length} resultado{flights.length === 1 ? '' : 's'}</small></div></div>
      {flights.map((flight) => (
        <button
          type="button"
          className="passenger-option"
          key={`${flight.cod_voo}-${flight.datahora_estimado_partida}`}
          aria-pressed={selected?.cod_voo === flight.cod_voo
            && selected.datahora_estimado_partida === flight.datahora_estimado_partida}
          onClick={() => setSelected(flight)}
        >
          <span className="passenger-avatar">✈</span>
          <span>
            <b>Voo {flight.cod_voo} · {flight.cod_aeroporto_origem} → {flight.cod_aeroporto_destino}</b>
            <small>{formatShortDateTime(flight.datahora_estimado_partida)} · {flight.modelo_aeronave}</small>
          </span>
          <span className="arrow">
            <StatusBadge status={flight.status_atual} />
            {selected?.cod_voo === flight.cod_voo ? ' ✓' : ' Selecionar'}
          </span>
        </button>
      ))}
    </div>}
    {!loading && searched && flights.length === 0 && !error && (
      <p className="empty-result">Nenhum voo encontrado para os filtros informados.</p>
    )}
    {selected && <>
      <div className="form-grid">
        <label>Assento <span>(opcional, ex.: 08A)</span>
          <input value={seat} onChange={(event) => setSeat(event.target.value)} placeholder="Sem assento" maxLength={4} />
        </label>
      </div>
      <SeatMap seats={seats.data} selected={seat.trim().toUpperCase()} onSelect={setSeat} />
      {seats.error && <ErrorMessage message={seats.error} />}
    </>}
  </ConfirmDialog>;
}
