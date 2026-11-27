import { useState, type ComponentType } from 'react';
import type { PageProps } from '../navigation';
import AboveMaintenanceAverage from './reports/AboveMaintenanceAverage';
import DelayRanking from './reports/DelayRanking';
import MaintenanceAverage from './reports/MaintenanceAverage';
import OccupancyReport from './reports/OccupancyReport';

type ReportTab = {
  id: string;
  label: string;
  description: string;
  query: string;
  component: ComponentType<{ operationDate: string }>;
};

const TABS: ReportTab[] = [
  {
    id: 'occupancy',
    label: 'Ocupação',
    description: 'Taxa de ocupação agrupada por rota e/ou modelo de aeronave num intervalo de datas.',
    query: 'getOccupancyReport',
    component: OccupancyReport,
  },
  {
    id: 'delays',
    label: 'Ranking de atrasos',
    description: 'Aeroportos com mais atrasos acima de um limite e/ou cancelamentos num intervalo de datas.',
    query: 'getDelayRanking',
    component: DelayRanking,
  },
  {
    id: 'maintenance-average',
    label: 'Média de manutenção',
    description: 'Tempo médio de manutenção, em dias, por modelo de aeronave.',
    query: 'getMaintenanceAverageByModel',
    component: MaintenanceAverage,
  },
  {
    id: 'above-average',
    label: 'Acima da média',
    description: 'Aeronaves que excedem a média de dias de manutenção da frota no último ano.',
    query: 'getAircraftAboveMaintenanceAverage',
    component: AboveMaintenanceAverage,
  },
];

export default function Reports({ operationDate }: PageProps) {
  const [active, setActive] = useState(TABS[0].id);
  const tab = TABS.find((item) => item.id === active) ?? TABS[0];
  const Report = tab.component;

  return <section className="panel feature-view">
    <div className="report-tabs" role="tablist">
      {TABS.map((item) => (
        <button key={item.id} role="tab" aria-selected={item.id === tab.id} className={item.id === tab.id ? 'report-tab active' : 'report-tab'} onClick={() => setActive(item.id)}>
          {item.label}
        </button>
      ))}
    </div>
    <div className="panel-heading"><div><h2>{tab.label}</h2><p>{tab.description}</p></div><span className="endpoint">{tab.query}</span></div>
    <Report key={tab.id} operationDate={operationDate} />
  </section>;
}
