import { ErrorMessage, EmptyState, Loading } from '../components/Feedback';
import { useQuery } from '../hooks';
import { AIRCRAFT_STATUS, formatDate, formatDateTime, formatNumber, statusLabel } from '../format';
import type { PageProps } from '../navigation';

type Summary = {
  voos_dia: number;
  voos_por_status: Record<string, number>;
  voos_atrasados: number;
  voos_cancelados: number;
  total_aeronaves: number;
  aeronaves_por_status: Record<string, number>;
  passageiros_dia: number;
};

type HourMovement = { hora: number; partidas: number; chegadas: number };

type ActivityEvent = {
  tipo: 'voo' | 'aeronave';
  datahora: string;
  status: string;
  descricao: string | null;
  cod_voo: number | null;
  datahora_estimado_partida: string | null;
  cod_aeronave: number | null;
  detalhe: string | null;
};

const FLEET_COLORS: Record<string, string> = {
  em_operacao: '#4abd8b',
  em_manutencao: '#efb163',
  indisponivel: '#cbd2dc',
  fora_de_servico: '#e57373',
};

const EVENT_ICONS: Record<string, [string, string]> = {
  concluido: ['✓', 'green-bg'],
  em_operacao: ['✓', 'green-bg'],
  em_voo: ['✈', 'blue-bg'],
  programado: ['◷', 'blue-bg'],
  atrasado: ['!', 'orange-bg'],
  em_manutencao: ['⚙', 'orange-bg'],
  cancelado: ['✕', 'red-bg'],
  fora_de_servico: ['✕', 'red-bg'],
  indisponivel: ['–', 'gray-bg'],
};

function percent(part: number, total: number): number {
  return total > 0 ? (100 * part) / total : 0;
}

function MovementChart({ hours }: { hours: HourMovement[] }) {
  const max = Math.max(1, ...hours.map((hour) => Math.max(hour.partidas, hour.chegadas)));
  const departures = hours.reduce((total, hour) => total + hour.partidas, 0);
  const arrivals = hours.reduce((total, hour) => total + hour.chegadas, 0);
  return <>
    <div className="hour-chart" role="img" aria-label={`${departures} partidas e ${arrivals} chegadas no dia`}>
      <div className="hour-chart-axis"><span>{max}</span><span>{max > 1 ? Math.round(max / 2) : ''}</span><span>0</span></div>
      <div className="hour-chart-bars">
        {hours.map((hour) => (
          <div className="hour-column" key={hour.hora} title={`${String(hour.hora).padStart(2, '0')}h: ${hour.partidas} partida(s), ${hour.chegadas} chegada(s)`}>
            <div className="hour-bars">
              <i className="bar-departure" style={{ height: `${percent(hour.partidas, max)}%` }} />
              <i className="bar-arrival" style={{ height: `${percent(hour.chegadas, max)}%` }} />
            </div>
            <span>{hour.hora % 3 === 0 ? `${String(hour.hora).padStart(2, '0')}h` : ''}</span>
          </div>
        ))}
      </div>
    </div>
    <div className="legend"><span><i className="legend-dot purple-dot" /> Partidas <b>{departures}</b></span><span><i className="legend-dot blue-dot" /> Chegadas <b>{arrivals}</b></span></div>
  </>;
}

function FleetDonut({ byStatus, total }: { byStatus: Record<string, number>; total: number }) {
  let start = 0;
  const segments = Object.keys(AIRCRAFT_STATUS).map((status) => {
    const size = percent(byStatus[status] ?? 0, total);
    const segment = `${FLEET_COLORS[status]} ${start}% ${start + size}%`;
    start += size;
    return segment;
  });
  const background = total > 0 ? `conic-gradient(${segments.join(', ')}, #dfe4eb ${start}% 100%)` : '#dfe4eb';
  return <div className="donut-wrap">
    <div className="donut" style={{ background }}><div><strong>{total}</strong><small>aeronaves</small></div></div>
    <div className="status-list">
      {Object.keys(AIRCRAFT_STATUS).map((status) => (
        <div key={status}><i style={{ background: FLEET_COLORS[status] }} /><span>{statusLabel(status)}</span><b>{byStatus[status] ?? 0}</b></div>
      ))}
    </div>
  </div>;
}

export default function Overview({ navigate, operationDate }: PageProps) {
  const summary = useQuery<Summary>('getDashboardSummary', [operationDate]);
  const movements = useQuery<HourMovement>('getHourlyMovements', [operationDate]);
  const activity = useQuery<ActivityEvent>('getRecentActivity', [6]);
  const data = summary.data[0];
  const inOperation = data?.aeronaves_por_status?.em_operacao ?? 0;
  const fleetShare = percent(inOperation, data?.total_aeronaves ?? 0);
  const completed = data?.voos_por_status?.concluido ?? 0;
  const flying = data?.voos_por_status?.em_voo ?? 0;

  return <>
    <ErrorMessage message={summary.error} />
    <section className="metric-grid">
      <article className="metric-card">
        <div className="metric-top"><span>VOOS NO DIA</span><span className="metric-icon blue">✈</span></div>
        <strong>{data ? formatNumber(data.voos_dia) : '—'}</strong>
        <small className="positive">{completed} concluído{completed === 1 ? '' : 's'} <em>· {flying} em voo</em></small>
      </article>
      <article className="metric-card">
        <div className="metric-top"><span>FROTA EM OPERAÇÃO</span><span className="metric-icon green">✓</span></div>
        <strong>{data ? inOperation : '—'} <small>/ {data?.total_aeronaves ?? '—'}</small></strong>
        <small className="positive">{formatNumber(fleetShare, 1)}% <em>da frota</em></small>
        <div className="progress"><span style={{ width: `${fleetShare}%` }} /></div>
      </article>
      <article className="metric-card">
        <div className="metric-top"><span>PASSAGEIROS NO DIA</span><span className="metric-icon purple">◉</span></div>
        <strong>{data ? formatNumber(data.passageiros_dia) : '—'}</strong>
        <small className="positive"><em>com reserva ativa em voos do dia</em></small>
      </article>
      <article className="metric-card alert-card">
        <div className="metric-top"><span>ATRASOS E CANCELAMENTOS</span><span className="metric-icon orange">!</span></div>
        <strong>{data ? data.voos_atrasados + data.voos_cancelados : '—'}</strong>
        <small className="warning">voos com ocorrência</small>
        <div className="alert-bar"><span /> {data?.voos_atrasados ?? 0} atrasado(s) · {data?.voos_cancelados ?? 0} cancelado(s)</div>
      </article>
    </section>

    <section className="dashboard-grid">
      <article className="panel activity-panel">
        <div className="panel-heading"><div><h2>Movimentação de voos</h2><p>Partidas e chegadas previstas por hora em {formatDate(operationDate)}</p></div></div>
        <ErrorMessage message={movements.error} />
        {movements.loading && movements.data.length === 0 ? <Loading /> : <MovementChart hours={movements.data} />}
      </article>
      <article className="panel status-panel">
        <div className="panel-heading"><div><h2>Status operacional</h2><p>Distribuição atual da frota</p></div><button className="text-button" onClick={() => navigate({ page: 'fleet' })}>Ver frota →</button></div>
        {data ? <FleetDonut byStatus={data.aeronaves_por_status ?? {}} total={data.total_aeronaves} /> : <Loading />}
      </article>
    </section>

    <section className="lower-grid">
      <article className="panel">
        <div className="panel-heading"><div><h2>Acesso rápido</h2><p>Acesse as funcionalidades mais usadas</p></div></div>
        <div className="quick-list">
          <button className="quick-item" onClick={() => navigate({ page: 'flights' })}><span className="quick-icon q1">✈</span><span><b>Consultar voos</b><small>Por data, rota, aeroporto ou status</small></span><span className="arrow">→</span></button>
          <button className="quick-item" onClick={() => navigate({ page: 'airports' })}><span className="quick-icon q2">⌖</span><span><b>Painel do aeroporto</b><small>Partidas e chegadas do dia</small></span><span className="arrow">→</span></button>
          <button className="quick-item" onClick={() => navigate({ page: 'reports' })}><span className="quick-icon q1">▤</span><span><b>Relatórios</b><small>Ocupação, atrasos e manutenção</small></span><span className="arrow">→</span></button>
          <button className="quick-item" onClick={() => navigate({ page: 'passengers' })}><span className="quick-icon q0">◉</span><span><b>Buscar passageiro</b><small>Perfil e histórico de voos</small></span><span className="arrow">→</span></button>
        </div>
      </article>
      <article className="panel">
        <div className="panel-heading"><div><h2>Atividade recente</h2><p>Últimas mudanças de status de voos e aeronaves</p></div></div>
        <ErrorMessage message={activity.error} />
        {activity.loading && activity.data.length === 0 && <Loading />}
        {!activity.loading && activity.data.length === 0 && !activity.error && <EmptyState>Nenhuma atividade registrada.</EmptyState>}
        <div className="timeline">
          {activity.data.map((event, index) => {
            const [icon, tone] = EVENT_ICONS[event.status] ?? ['•', 'gray-bg'];
            const openFlight = event.tipo === 'voo' && event.cod_voo != null && event.datahora_estimado_partida
              ? () => navigate({ page: 'flights', flight: { cod_voo: event.cod_voo!, datahora_estimado_partida: event.datahora_estimado_partida! } })
              : undefined;
            return <div key={`${event.tipo}-${event.datahora}-${index}`} className={openFlight ? 'clickable' : undefined} onClick={openFlight} role={openFlight ? 'button' : undefined} tabIndex={openFlight ? 0 : undefined} onKeyDown={openFlight ? (keyEvent) => { if (keyEvent.key === 'Enter') openFlight(); } : undefined}>
              <span className={`timeline-icon ${tone}`}>{icon}</span>
              <p>
                <b>{event.tipo === 'voo' ? `Voo ${event.cod_voo}` : `Aeronave ${event.cod_aeronave}`}</b> {statusLabel(event.status).toLowerCase()}
                {event.descricao ? ` · ${event.descricao}` : ''}
                <small>{formatDateTime(event.datahora)} · {event.detalhe ?? ''}</small>
              </p>
            </div>;
          })}
        </div>
      </article>
    </section>
  </>;
}
