export type Bar = {
  label: string;
  value: number;
  /** Text shown next to the bar (defaults to the value). */
  display?: string;
  /** Bar color: 'warning' highlights the bar. */
  tone?: 'default' | 'warning';
};

type BarChartProps = {
  bars: Bar[];
  /** Reference line (e.g. the fleet average), in the same unit as the values. */
  reference?: { value: number; label: string };
};

/** Horizontal bar chart in plain CSS (no chart library). */
export default function BarChart({ bars, reference }: BarChartProps) {
  if (bars.length === 0) return null;
  const max = Math.max(...bars.map((bar) => bar.value), reference?.value ?? 0, 0) || 1;
  return (
    <div className="bar-chart" role="img" aria-label={bars.map((bar) => `${bar.label}: ${bar.display ?? bar.value}`).join('; ')}>
      {bars.map((bar, index) => (
        <div className="bar-row" key={`${bar.label}-${index}`}>
          <span className="bar-label" title={bar.label}>{bar.label}</span>
          <span className="bar-track">
            <i className={bar.tone === 'warning' ? 'warning' : undefined} style={{ width: `${(100 * Math.max(0, bar.value)) / max}%` }} />
            {reference && <em className="bar-reference" style={{ left: `${(100 * reference.value) / max}%` }} title={reference.label} />}
          </span>
          <span className="bar-value">{bar.display ?? bar.value}</span>
        </div>
      ))}
      {reference && <p className="bar-legend"><em className="bar-reference-key" /> {reference.label}</p>}
    </div>
  );
}
