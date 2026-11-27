import { useState } from 'react';
import { runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import type { BaggageReceipt } from '../components/Receipt';
import { formatWeight } from '../format';
import type { FlightKey } from '../navigation';
import type { FlightPassenger } from '../types';

/** Maximum weight per bag (decision 5 of the specs README; checked again in the database). */
const MAX_WEIGHT_KG = 32;

type BaggageDialogProps = {
  flight: FlightKey;
  passenger: FlightPassenger;
  onDone: (receipt: BaggageReceipt) => void;
  onClose: () => void;
};

/** RF14: dispatch one bag for a passenger who already checked in. */
export default function BaggageDialog({ flight, passenger, onDone, onClose }: BaggageDialogProps) {
  const [weight, setWeight] = useState('');
  const value = Number(weight.replace(',', '.'));
  const valid = weight.trim() !== '' && Number.isFinite(value) && value > 0 && value <= MAX_WEIGHT_KG;

  async function confirm() {
    const [receipt] = await runQuery<BaggageReceipt>('checkBaggage', [
      passenger.cod_passageiro, flight.cod_voo, flight.datahora_estimado_partida, value,
    ]);
    if (receipt) onDone(receipt);
  }

  return <ConfirmDialog title={`Despachar bagagem — ${passenger.nome}`} confirmLabel="Despachar e gerar etiqueta" onConfirm={confirm} onClose={onClose} disabled={!valid}>
    <p>
      Assento {passenger.assento ?? '—'} · {passenger.qtd_bagagens > 0
        ? `${passenger.qtd_bagagens} bagagem(ns) já despachada(s), ${formatWeight(passenger.peso_bagagens)}`
        : 'nenhuma bagagem despachada neste voo'}.
    </p>
    <div className="form-grid">
      <label>Peso (kg) <span>(máximo {MAX_WEIGHT_KG} kg)</span>
        <input type="number" min="0.1" max={MAX_WEIGHT_KG} step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} required autoFocus />
      </label>
    </div>
    {weight.trim() !== '' && !valid && <p className="field-hint">Informe um peso maior que 0 e de até {MAX_WEIGHT_KG} kg.</p>}
  </ConfirmDialog>;
}
