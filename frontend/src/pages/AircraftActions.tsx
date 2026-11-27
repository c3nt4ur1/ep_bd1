import { useState } from 'react';
import { runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { AIRCRAFT_STATUS, formatShortDateTime, fromDateTimeInput, nowInputValue } from '../format';
import { flightKey, type Navigate } from '../navigation';
import type { AircraftInfo, AvailabilityFlight } from '../types';

type Dialog = 'start' | 'finish' | 'status' | null;

type StartedMaintenance = {
  cod_manutencao: number;
  tipo_manutencao: string;
  data_inicio: string;
  voos_afetados: AvailabilityFlight[];
};

type FinishedMaintenance = { duracao_dias: number; tipo_manutencao: string };

const MAINTENANCE_TYPES = ['Inspecao preventiva', 'Manutencao de rotina', 'Corretiva', 'Grande revisao'];
const MANUAL_STATUSES = ['em_operacao', 'indisponivel', 'fora_de_servico'];

type AircraftActionsProps = {
  aircraft: AircraftInfo;
  navigate: Navigate;
  /** Called after a successful write, to reload the page data. */
  onChanged: (message: string) => void;
};

/** RF09: start/finish maintenance and change the aircraft status. */
export default function AircraftActions({ aircraft, navigate, onChanged }: AircraftActionsProps) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form, setForm] = useState({ tipo: '', descricao: '', datahora: nowInputValue(), status: 'indisponivel' });
  const [started, setStarted] = useState<StartedMaintenance | null>(null);
  const hasOpenMaintenance = aircraft.cod_manutencao_aberta != null;
  const canStart = !hasOpenMaintenance && !['em_manutencao', 'fora_de_servico'].includes(aircraft.status_atual ?? '');

  function open(next: Dialog) {
    setForm({
      tipo: '',
      descricao: '',
      datahora: nowInputValue(),
      status: MANUAL_STATUSES.find((status) => status !== aircraft.status_atual) ?? 'indisponivel',
    });
    setDialog(next);
  }

  async function startMaintenance() {
    const [result] = await runQuery<StartedMaintenance>('startMaintenance', [
      aircraft.cod_aeronave, form.tipo.trim(), form.descricao.trim(), fromDateTimeInput(form.datahora),
    ]);
    setDialog(null);
    setStarted(result ?? null);
    onChanged(`Manutenção iniciada na aeronave ${aircraft.cod_aeronave}.`);
  }

  async function finishMaintenance() {
    const [result] = await runQuery<FinishedMaintenance>('finishMaintenance', [aircraft.cod_aeronave, fromDateTimeInput(form.datahora)]);
    setDialog(null);
    onChanged(`Manutenção encerrada (${result?.duracao_dias ?? '?'} dia(s)); aeronave em operação.`);
  }

  async function updateStatus() {
    await runQuery('updateAircraftStatus', [aircraft.cod_aeronave, form.status, fromDateTimeInput(form.datahora)]);
    setDialog(null);
    onChanged(`Status da aeronave ${aircraft.cod_aeronave} alterado.`);
  }

  return <>
    <div className="action-bar">
      <button className="secondary-button" onClick={() => open('start')} disabled={!canStart} title={canStart ? undefined : 'A aeronave já está em manutenção ou fora de serviço.'}>⚙ Iniciar manutenção</button>
      <button className="secondary-button" onClick={() => open('finish')} disabled={!hasOpenMaintenance} title={hasOpenMaintenance ? undefined : 'Não há manutenção em aberto.'}>✓ Encerrar manutenção</button>
      <button className="secondary-button" onClick={() => open('status')}>◉ Alterar status</button>
    </div>

    {dialog === 'start' && <ConfirmDialog title={`Iniciar manutenção — aeronave ${aircraft.cod_aeronave}`} confirmLabel="Iniciar manutenção" onConfirm={startMaintenance} onClose={() => setDialog(null)} disabled={!form.tipo.trim()}>
      <p>A aeronave passa a <b>em manutenção</b>. Voos já programados não são alterados: troque a aeronave ou cancele cada voo afetado.</p>
      <div className="form-grid">
        <label className="wide">Tipo de manutenção
          <input list="maintenance-types" value={form.tipo} onChange={(event) => setForm({ ...form, tipo: event.target.value })} required />
          <datalist id="maintenance-types">{MAINTENANCE_TYPES.map((type) => <option key={type} value={type} />)}</datalist>
        </label>
        <label className="wide">Descrição <span>(opcional)</span><textarea rows={3} value={form.descricao} onChange={(event) => setForm({ ...form, descricao: event.target.value })} /></label>
        <label>Início<input type="datetime-local" value={form.datahora} onChange={(event) => setForm({ ...form, datahora: event.target.value })} required /></label>
      </div>
    </ConfirmDialog>}

    {dialog === 'finish' && <ConfirmDialog title={`Encerrar manutenção — aeronave ${aircraft.cod_aeronave}`} confirmLabel="Encerrar manutenção" onConfirm={finishMaintenance} onClose={() => setDialog(null)}>
      <p>Encerra <b>{aircraft.tipo_manutencao_aberta}</b>, aberta em {formatShortDateTime(aircraft.inicio_manutencao_aberta)}, e devolve a aeronave à operação.</p>
      <div className="form-grid">
        <label>Fim da manutenção<input type="datetime-local" value={form.datahora} onChange={(event) => setForm({ ...form, datahora: event.target.value })} required /></label>
      </div>
    </ConfirmDialog>}

    {dialog === 'status' && <ConfirmDialog title={`Alterar status — aeronave ${aircraft.cod_aeronave}`} confirmLabel="Alterar status" onConfirm={updateStatus} onClose={() => setDialog(null)}>
      <p>Status atual: <StatusBadge status={aircraft.status_atual} />. Para manutenção, use “Iniciar manutenção”.</p>
      <div className="form-grid">
        <label>Novo status
          <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
            {MANUAL_STATUSES.map((status) => <option key={status} value={status}>{AIRCRAFT_STATUS[status]}</option>)}
          </select>
        </label>
        <label>A partir de<input type="datetime-local" value={form.datahora} onChange={(event) => setForm({ ...form, datahora: event.target.value })} required /></label>
      </div>
    </ConfirmDialog>}

    {started && <Modal title="Manutenção iniciada" onClose={() => setStarted(null)}>
      <p><b>{started.tipo_manutencao}</b> a partir de {formatShortDateTime(started.data_inicio)} (manutenção nº {started.cod_manutencao}).</p>
      {started.voos_afetados.length === 0
        ? <p>Nenhum voo programado para esta aeronave a partir do início da manutenção.</p>
        : <>
          <p>Voos afetados — abra cada um para trocar a aeronave ou cancelar:</p>
          <ul className="affected-list">
            {started.voos_afetados.map((flight) => (
              <li key={`${flight.cod_voo}-${flight.datahora_estimado_partida}`}>
                <span>Voo <b>{flight.cod_voo}</b> · {flight.origem} → {flight.destino} · {formatShortDateTime(flight.datahora_estimado_partida)} <StatusBadge status={flight.status} /></span>
                <button className="text-button" onClick={() => navigate({ page: 'flights', flight: flightKey(flight) })}>Abrir voo →</button>
              </li>
            ))}
          </ul>
        </>}
    </Modal>}
  </>;
}
