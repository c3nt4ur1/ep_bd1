import { useState, type FormEvent } from 'react';
import BarChart from '../../components/BarChart';
import DataTable, { type Column } from '../../components/DataTable';
import { ErrorMessage } from '../../components/Feedback';
import { formatNumber } from '../../format';
import { useQuery } from '../../hooks';

type AverageRow = {
  cod_modelo_aeronave: number;
  fabricante: string;
  modelo: string;
  qtd_manutencoes: number;
  media_dias: number | null;
  min_dias: number | null;
  max_dias: number | null;
};

function days(value: number | null, fractionDigits = 0): string {
  return value == null ? 'sem dados' : `${formatNumber(value, fractionDigits)} dia(s)`;
}

const COLUMNS: Column<AverageRow>[] = [
  { key: 'modelo', header: 'Modelo de aeronave', render: (row) => <b>{row.fabricante} {row.modelo}</b> },
  { key: 'qtd_manutencoes', header: 'Manutenções encerradas', align: 'right' },
  { key: 'media_dias', header: 'Média', align: 'right', render: (row) => <b>{days(row.media_dias, 2)}</b> },
  { key: 'min_dias', header: 'Mínimo', align: 'right', render: (row) => days(row.min_dias) },
  { key: 'max_dias', header: 'Máximo', align: 'right', render: (row) => days(row.max_dias) },
];

/** RF17: average maintenance time (days) per aircraft model. */
export default function MaintenanceAverage() {
  const types = useQuery<{ tipo_manutencao: string }>('listMaintenanceTypes');
  const [type, setType] = useState('');
  const [applied, setApplied] = useState('');
  const report = useQuery<AverageRow>('getMaintenanceAverageByModel', [applied]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (type.trim() === applied) report.reload();
    else setApplied(type.trim());
  }

  const withData = report.data.filter((row) => row.media_dias != null);

  return <>
    <form onSubmit={submit}>
      <div className="form-grid report-form one">
        <label>Tipo de manutenção <span>(opcional)</span>
          <input list="report-maintenance-types" value={type} onChange={(event) => setType(event.target.value)} placeholder="Todos os tipos" />
          <datalist id="report-maintenance-types">{types.data.map((item) => <option key={item.tipo_manutencao} value={item.tipo_manutencao} />)}</datalist>
        </label>
      </div>
      <div className="form-footer">
        <span className="selected-hint">“Tipo de aeronave” = modelo. Só manutenções encerradas entram na média (dias de calendário, contagem inclusiva).</span>
        <button className="primary-button" disabled={report.loading}>{report.loading ? 'Gerando…' : 'Atualizar  →'}</button>
      </div>
    </form>
    <ErrorMessage message={report.error || types.error} />
    <p className="result-count">{applied ? `Tipo de manutenção: ${applied}` : 'Todos os tipos de manutenção'} · {withData.length} de {report.data.length} modelos com dados</p>
    <BarChart bars={withData.map((row) => ({ label: `${row.fabricante} ${row.modelo}`, value: Number(row.media_dias), display: days(row.media_dias, 2) }))} />
    <DataTable columns={COLUMNS} rows={report.data} rowKey={(row) => String(row.cod_modelo_aeronave)} loading={report.loading} empty="Nenhum modelo cadastrado." />
  </>;
}
