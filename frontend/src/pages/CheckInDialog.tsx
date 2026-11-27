import { useState } from 'react';
import { runQuery } from '../api';
import type { BoardingPassData } from '../components/BoardingPass';
import ConfirmDialog from '../components/ConfirmDialog';
import SeatMap, { type Seat } from '../components/SeatMap';
import type { FlightKey } from '../navigation';
import type { FlightPassenger } from '../types';

type CheckInDialogProps = {
  flight: FlightKey;
  passenger: FlightPassenger;
  seats: Seat[];
  onDone: (pass: BoardingPassData) => void;
  onClose: () => void;
};

/** RF13: check-in with an optional seat, typed or picked on the seat map. */
export default function CheckInDialog({ flight, passenger, seats, onDone, onClose }: CheckInDialogProps) {
  const [seat, setSeat] = useState('');

  async function confirm() {
    const [pass] = await runQuery<BoardingPassData>('checkIn', [
      passenger.cod_passageiro, flight.cod_voo, flight.datahora_estimado_partida, seat.trim(),
    ]);
    if (pass) onDone(pass);
  }

  return <ConfirmDialog title={`Check-in — ${passenger.nome}`} confirmLabel="Realizar check-in" onConfirm={confirm} onClose={onClose} wide>
    <p>
      Assento reservado: <b>{passenger.assento ?? 'nenhum'}</b>. Deixe o campo vazio para manter o assento reservado
      (ou sortear um livre) ou escolha outro assento livre no mapa.
    </p>
    <div className="form-grid">
      <label>Assento <span>(opcional, ex.: 08A)</span>
        <input value={seat} onChange={(event) => setSeat(event.target.value)} placeholder={passenger.assento ?? 'automático'} maxLength={4} />
      </label>
    </div>
    <SeatMap seats={seats} selected={seat.trim().toUpperCase() || undefined} onSelect={setSeat} allowSeat={passenger.assento ?? undefined} />
  </ConfirmDialog>;
}
