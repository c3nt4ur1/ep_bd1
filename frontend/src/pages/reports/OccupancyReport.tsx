import { useState, type FormEvent } from 'react';
import BarChart from '../../components/BarChart';
import DataTable, { type Column } from '../../components/DataTable';
import { ErrorMessage } from '../../components/Feedback';
import { addDays, formatDate, formatNumber, formatPercent } from '../../format';
import { useQuery } from '../../hooks';

type Grouping = 'rota' | 'modelo' | 'rota_modelo';

const GROUPINGS: Record<Grouping, string> = {
  rota: 'Rota',
  modelo: 'Modelo de aeronave',
  rota_modelo: 'Rota e modelo',
};

type OccupancyRow = {
  rota: string | null;
  modelo: string | null;
  qtd_voos: number;
  assentos_ocupados: number;
  assentos_ofertados: number;
  taxa_ocupacao_pct: number;
};

type Params = { inicio: string; fim: string; agrupamento: Grouping };

function groupLabel(row: OccupancyRow): string {
  return [row.rota, row.modelo].filter(Boolean).join(' · ') || 'Todos';
}

/** RF15: occupancy grouped by route and/or aircraft model in a date range. */
export default function OccupancyReport({ operationDate }: { operationDate: string }) {
  const [form, setForm] = useState<Params>({ inicio: operationDate, fim: addDays(operationDate, 6), agrupamento: 'rota' });
  const [applied, setApplied] = useState<Params | null>(null);
  const [formError, setFormError] = useState('');
  const report = useQuery<OccupancyRow>(applied ? 'getOccupancyReport' : null, applied ? [applied.inicio, applied.fim, applied.agrupamento] : []);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.inicio || !form.fim || form.fim < form.inicio) {
      setFormError('Informe um intervalo em que o fim não seja anterior ao início.');
      return;
    }
    if (!(form.agrupamento in GROUPINGS)) {
      setFormError('Agrupamento inválido.');
      return;
    }
    setFormError('');
    if (applied && JSON.stringify(applied) === JSON.stringify(form)) report.reload();
    else setApplied({ ...form });
  }

  const columns: Column<OccupancyRow>[] = [
    ...(applied?.agrupamento !== 'modelo' ? [{ key: 'rota', header: 'Rota' } as Column<OccupancyRow>] : []),
    ...(applied?.agrupamento !== 'rota' ? [{ key: 'modelo', header: 'Modelo' } as Column<OccupancyRow>] : []),
    { key: 'qtd_voos', header: 'Voos', align: 'right' },
    { key: 'assentos_ocupados', header: 'Assentos ocupados', align: 'right', render: (row) => formatNumber(row.assentos_ocupados) },
    { key: 'assentos_ofertados', header: 'Assentos ofertados', align: 'right', render: (row) => formatNumber(row.assentos_ofertados) },
    { key: 'taxa_ocupacao_pct', header: 'Ocupação', align: 'right', render: (row) => <b>{formatPercent(row.taxa_ocupacao_pct)}</b> },
  ];

  return <>
    <form onSubmit={submit}>
      <div className="form-grid report-form">
        <label>Início<input type="date" value={form.inicio} onChange={(event) => setForm({ ...form, inicio: event.target.value })} required /></label>
        <label>Fim<input type="date" value={form.fim} onChange={(event) => setForm({ ...form, fim: event.target.value })} required /></label>
        <label>Agrupar por
          <select value={form.agrupamento} onChange={(event) => setForm({ ...form, agrupamento: event.target.value as Grouping })}>
            {Object.entries(GROUPINGS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="form-footer">
        <span className="selected-hint">Voos cancelados ficam fora; reservas canceladas não ocupam assento. Datas inclusivas.</span>
        <button className="primary-button" disabled={report.loading}>{report.loading ? 'Gerando…' : 'Gerar relatório  →'}</button>
      </div>
    </form>
    <ErrorMessage message={formError || report.error} />
    {applied && <>
      <p className="result-count">{GROUPINGS[applied.agrupamento]} · {formatDate(applied.inicio)} a {formatDate(applied.fim)} · {report.data.length} grupo(s)</p>
      <BarChart bars={report.data.map((row) => ({ label: groupLabel(row), value: Number(row.taxa_ocupacao_pct), display: formatPercent(row.taxa_ocupacao_pct) }))} />
      <DataTable columns={columns} rows={report.data} rowKey={(row, index) => `${groupLabel(row)}-${index}`} loading={report.loading} empty="Nenhum voo no período." />
    </>}
  </>;
}
