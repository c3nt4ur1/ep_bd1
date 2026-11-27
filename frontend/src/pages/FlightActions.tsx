import { useState } from 'react';
import { runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';
import { formatDateTime, fromDateTimeInput, nowInputValue } from '../format';
import type { FlightKey } from '../navigation';
import type { FlightInfo } from '../types';

type FlightEvent = 'embarque' | 'decolagem' | 'pouso';
type Dialog = FlightEvent | 'cancel' | null;

type CancelResult = {
  passageiros_afetados: number;
  bagagens_pendentes: string[];
};

type EventResult = { status_atual: string; passageiros_no_show: number };

const EVENT_LABELS: Record<FlightEvent, string> = {
  embarque: 'embarque',
  decolagem: 'decolagem',
  pouso: 'pouso',
};

const EVENT_DONE: Record<FlightEvent, string> = {
  embarque: 'Embarque registrado',
  decolagem: 'Decolagem registrada',
  pouso: 'Pouso registrado',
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
  const [time, setTime] = useState(nowInputValue());
  const [cancelled, setCancelled] = useState<CancelResult | null>(null);
  const status = info.status_atual ?? 'programado';
  const beforeDeparture = ['programado', 'atrasado'].includes(status);

  function open(next: Dialog) {
    setReason('');
    setTime(nowInputValue());
    setDialog(next);
  }

  async function registerEvent(event: FlightEvent) {
    const [result] = await runQuery<EventResult>('registerFlightEvent', [
      flight.cod_voo, flight.datahora_estimado_partida, event, fromDateTimeInput(time),
    ]);
    setDialog(null);
    const noShow = result?.passageiros_no_show ?? 0;
    onChanged(event === 'decolagem' && noShow > 0
      ? `Decolagem registrada; ${noShow} reserva(s) sem embarque marcada(s) como no-show.`
      : `${EVENT_DONE[event]} para o voo ${info.cod_voo}.`);
  }

  async function cancelFlight() {
    const [result] = await runQuery<CancelResult>('cancelFlight', [flight.cod_voo, flight.datahora_estimado_partida, reason.trim()]);
    setDialog(null);
    setCancelled(result ?? { passageiros_afetados: 0, bagagens_pendentes: [] });
    onChanged(`Voo ${info.cod_voo} cancelado.`);
  }

  const eventDialog = dialog === 'embarque' || dialog === 'decolagem' || dialog === 'pouso' ? dialog : null;

  return <>
    <div className="action-bar">
      <button className="secondary-button" onClick={() => open('embarque')} disabled={!beforeDeparture || Boolean(info.datahora_embarque)}
        title={info.datahora_embarque ? 'Embarque já registrado.' : beforeDeparture ? undefined : 'Disponível antes da decolagem.'}>
        ⇥ Registrar embarque
      </button>
      <button className="secondary-button" onClick={() => open('decolagem')} disabled={!beforeDeparture}
        title={beforeDeparture ? undefined : 'Disponível para voos programados ou atrasados.'}>
        ↗ Registrar decolagem
      </button>
      <button className="secondary-button" onClick={() => open('pouso')} disabled={status !== 'em_voo'}
        title={status === 'em_voo' ? undefined : 'Disponível para voos em voo.'}>
        ↘ Registrar pouso
      </button>
      <button
        className="secondary-button danger-outline"
        onClick={() => open('cancel')}
        disabled={!beforeDeparture}
        title={beforeDeparture ? undefined : 'Só voos programados ou atrasados podem ser cancelados.'}
      >
        ✕ Cancelar voo
      </button>
    </div>

    {eventDialog && <ConfirmDialog
      title={`Registrar ${EVENT_LABELS[eventDialog]} — voo ${info.cod_voo}`}
      confirmLabel={`Registrar ${EVENT_LABELS[eventDialog]}`}
      onConfirm={() => registerEvent(eventDialog)}
      onClose={() => setDialog(null)}
      disabled={!time}
    >
      {eventDialog === 'embarque' && <p>Registra o horário de início do embarque. O status do voo não muda.</p>}
      {eventDialog === 'decolagem' && <p>Grava a partida real ({formatDateTime(info.datahora_estimado_partida)} prevista) e muda o status para <b>em voo</b>. Reservas sem embarque viram <b>no-show</b>.</p>}
      {eventDialog === 'pouso' && <p>Grava a chegada real ({formatDateTime(info.datahora_estimado_chegada)} prevista) e conclui o voo.</p>}
      <div className="form-grid">
        <label>Horário<input type="datetime-local" value={time} onChange={(event) => setTime(event.target.value)} required /></label>
      </div>
    </ConfirmDialog>}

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
