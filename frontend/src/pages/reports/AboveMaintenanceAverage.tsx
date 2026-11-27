import { useState, type FormEvent } from 'react';
import BarChart from '../../components/BarChart';
import DataTable, { type Column } from '../../components/DataTable';
import { ErrorMessage } from '../../components/Feedback';
import { formatDate, formatNumber, todayISO } from '../../format';
import { useQuery } from '../../hooks';

type AboveRow = {
  cod_aeronave: number;
  modelo: string;
  qtd_manutencoes: number;
  dias_manutencao: number;
  media_frota: number;
  dias_acima_media: number;
  janela_inicio: string;
  janela_fim: string;
};

const COLUMNS: Column<AboveRow>[] = [
  { key: 'cod_aeronave', header: 'Aeronave', render: (row) => <b>{row.cod_aeronave}</b> },
  { key: 'modelo', header: 'Modelo' },
  { key: 'qtd_manutencoes', header: 'Manutenções no período', align: 'right' },
  { key: 'dias_manutencao', header: 'Dias em manutenção', align: 'right', render: (row) => <b>{row.dias_manutencao}</b> },
  { key: 'media_frota', header: 'Média da frota', align: 'right', render: (row) => formatNumber(row.media_frota, 2) },
  { key: 'dias_acima_media', header: 'Acima da média', align: 'right', render: (row) => `+${formatNumber(row.dias_acima_media, 2)}` },
];

/** RF18: aircraft whose maintenance days in the last year exceed the fleet average. */
export default function AboveMaintenanceAverage() {
  const [date, setDate] = useState(todayISO());
  const [applied, setApplied] = useState(todayISO());
  const report = useQuery<AboveRow>('getAircraftAboveMaintenanceAverage', [applied]);
  const first = report.data[0];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (date === applied) report.reload();
    else setApplied(date);
  }

  return <>
    <form onSubmit={submit}>
      <div className="form-grid report-form one">
        <label>Data de referência<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      </div>
      <div className="form-footer">
        <span className="selected-hint">Janela de um ano até a data de referência. Manutenções abertas contam até a referência; a média inclui aeronaves com 0 dias.</span>
        <button className="primary-button" disabled={report.loading}>{report.loading ? 'Gerando…' : 'Atualizar  →'}</button>
      </div>
    </form>
    <ErrorMessage message={report.error} />
    <p className="result-count">
      {first
        ? `Janela de ${formatDate(first.janela_inicio)} a ${formatDate(first.janela_fim)} · média da frota: ${formatNumber(first.media_frota, 2)} dia(s) · ${report.data.length} aeronave(s) acima da média`
        : `Referência: ${formatDate(applied || todayISO())}`}
    </p>
    {first && <BarChart
      bars={report.data.map((row) => ({ label: `${row.cod_aeronave} — ${row.modelo}`, value: row.dias_manutencao, display: `${row.dias_manutencao} dia(s)`, tone: 'warning' }))}
      reference={{ value: Number(first.media_frota), label: `Média da frota (${formatNumber(first.media_frota, 2)} dias)` }}
    />}
    <DataTable columns={COLUMNS} rows={report.data} rowKey={(row) => String(row.cod_aeronave)} loading={report.loading} empty="Nenhuma aeronave acima da média no período." />
  </>;
}
