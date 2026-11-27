import { useState } from 'react';
import { runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';
import { formatDateTime } from '../format';
import type { FlightKey } from '../navigation';
import type { FlightInfo } from '../types';

type Dialog = 'cancel' | null;

type CancelResult = {
  passageiros_afetados: number;
  bagagens_pendentes: string[];
};

type FlightActionsProps = {
  flight: FlightKey;
  info: FlightInfo;
  /** Called after a successful write, to reload the flight. */
  onChanged: (message: string) => void;
};

/** Flight operations, enabled according to the flight state machine (specs/03). */
export default function FlightActions({ flight, info, onChanged }: FlightActionsProps) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState('');
  const [cancelled, setCancelled] = useState<CancelResult | null>(null);
  const status = info.status_atual ?? 'programado';
  const beforeDeparture = ['programado', 'atrasado'].includes(status);

  async function cancelFlight() {
    const [result] = await runQuery<CancelResult>('cancelFlight', [flight.cod_voo, flight.datahora_estimado_partida, reason.trim()]);
    setDialog(null);
    setCancelled(result ?? { passageiros_afetados: 0, bagagens_pendentes: [] });
    onChanged(`Voo ${info.cod_voo} cancelado.`);
  }

  return <>
    <div className="action-bar">
      <button
        className="secondary-button danger-outline"
        onClick={() => { setReason(''); setDialog('cancel'); }}
        disabled={!beforeDeparture}
        title={beforeDeparture ? undefined : 'Só voos programados ou atrasados podem ser cancelados.'}
      >
        ✕ Cancelar voo
      </button>
    </div>

    {dialog === 'cancel' && <ConfirmDialog
      title={`Cancelar voo ${info.cod_voo}`}
      confirmLabel="Cancelar voo"
      danger
      onConfirm={cancelFlight}
      onClose={() => setDialog(null)}
      disabled={!reason.trim()}
    >
      <p>
        {info.cod_aeroporto_origem} → {info.cod_aeroporto_destino}, partida prevista em {formatDateTime(info.datahora_estimado_partida)}.
        As reservas ativas (compradas ou com check-in) serão canceladas. Esta operação não pode ser desfeita.
      </p>
      <div className="form-grid">
        <label className="wide">Motivo do cancelamento
          <textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} required autoFocus />
        </label>
      </div>
    </ConfirmDialog>}

    {cancelled && <Modal title={`Voo ${info.cod_voo} cancelado`} onClose={() => setCancelled(null)}>
      <p><b>{cancelled.passageiros_afetados}</b> reserva(s) cancelada(s).</p>
      {cancelled.bagagens_pendentes.length === 0
        ? <p>Nenhuma bagagem pendente.</p>
        : <>
          <p>Bagagens que precisam de tratamento manual:</p>
          <div className="tag-list">{cancelled.bagagens_pendentes.map((tag) => <span key={tag} className="tag">{tag}</span>)}</div>
        </>}
      <div className="modal-footer"><button className="primary-button" onClick={() => setCancelled(null)}>Fechar</button></div>
    </Modal>}
  </>;
}
