/**
 * Formatting helpers. Dates arrive from the API without time zone
 * ("2026-10-21T08:00:00"), so they are formatted from the text itself instead of
 * going through `Date`, which would apply the browser's time zone.
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;

type DateParts = { year: string; month: string; day: string; hour?: string; minute?: string };

function dateParts(value: unknown): DateParts | null {
  if (typeof value !== 'string') return null;
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  return { year, month, day, hour, minute };
}

/** 21/10/2026 */
export function formatDate(value: unknown): string {
  const parts = dateParts(value);
  return parts ? `${parts.day}/${parts.month}/${parts.year}` : value == null || value === '' ? '—' : String(value);
}

/** 08:00 */
export function formatTime(value: unknown): string {
  const parts = dateParts(value);
  return parts?.hour ? `${parts.hour}:${parts.minute}` : '—';
}

/** 21/10/2026 08:00 */
export function formatDateTime(value: unknown): string {
  const parts = dateParts(value);
  if (!parts) return value == null || value === '' ? '—' : String(value);
  return parts.hour
    ? `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`
    : `${parts.day}/${parts.month}/${parts.year}`;
}

/** 21/10 08:00 */
export function formatShortDateTime(value: unknown): string {
  const parts = dateParts(value);
  if (!parts) return value == null || value === '' ? '—' : String(value);
  return parts.hour ? `${parts.day}/${parts.month} ${parts.hour}:${parts.minute}` : `${parts.day}/${parts.month}`;
}

/** Date part (YYYY-MM-DD) of an API timestamp. */
export function datePart(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, 10) : '';
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Today's local date as YYYY-MM-DD. */
export function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Current local time as YYYY-MM-DDTHH:MM (value of an `<input type="datetime-local">`). */
export function nowInputValue(): string {
  const now = new Date();
  return `${todayISO()}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/** Converts an API timestamp to the value of an `<input type="datetime-local">`. */
export function toDateTimeInput(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, 16) : '';
}

/** Converts an `<input type="datetime-local">` value to the timestamp sent to the API. */
export function fromDateTimeInput(value: string): string {
  if (!value) return '';
  return value.length === 16 ? `${value}:00` : value;
}

/** Adds `days` to a YYYY-MM-DD date. */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "sexta-feira, 27 de novembro de 2026" */
export function longDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatNumber(value: unknown, fractionDigits = 0): string {
  const number = typeof value === 'number' ? value : Number(value);
  if (value == null || value === '' || Number.isNaN(number)) return '—';
  return number.toLocaleString('pt-BR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatPercent(value: unknown, fractionDigits = 1): string {
  const formatted = formatNumber(value, fractionDigits);
  return formatted === '—' ? formatted : `${formatted}%`;
}

export function formatWeight(value: unknown): string {
  const formatted = formatNumber(value, 2);
  return formatted === '—' ? formatted : `${formatted} kg`;
}

/** 7 min, 1 h 05 min */
export function formatMinutes(value: unknown): string {
  if (value == null || value === '') return '—';
  const minutes = Math.round(Number(value));
  if (Number.isNaN(minutes)) return '—';
  const sign = minutes < 0 ? '-' : '';
  const absolute = Math.abs(minutes);
  if (absolute < 60) return `${sign}${absolute} min`;
  return `${sign}${Math.floor(absolute / 60)} h ${pad(absolute % 60)} min`;
}

/** 111.111.111-01 */
export function formatCpf(value: unknown): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length !== 11) return value == null ? '—' : String(value);
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export const FLIGHT_STATUS: Record<string, string> = {
  programado: 'Programado',
  atrasado: 'Atrasado',
  em_voo: 'Em voo',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

export const AIRCRAFT_STATUS: Record<string, string> = {
  em_operacao: 'Em operação',
  em_manutencao: 'Em manutenção',
  indisponivel: 'Indisponível',
  fora_de_servico: 'Fora de serviço',
};

export const PASSENGER_STATUS: Record<string, string> = {
  comprado: 'Comprado',
  realizou_checkin: 'Check-in realizado',
  embarcou: 'Embarcou',
  no_show: 'No-show',
  cancelado: 'Cancelado',
};

export const BAGGAGE_STATUS: Record<string, string> = {
  registrada: 'Registrada',
  despachada: 'Despachada',
  entregue: 'Entregue',
  extraviada: 'Extraviada',
};

const OTHER_STATUS: Record<string, string> = {
  aberta: 'Aberta',
  encerrada: 'Encerrada',
};

export function statusLabel(status: unknown): string {
  if (status == null || status === '') return '—';
  const key = String(status);
  return FLIGHT_STATUS[key] ?? AIRCRAFT_STATUS[key] ?? PASSENGER_STATUS[key]
    ?? BAGGAGE_STATUS[key] ?? OTHER_STATUS[key] ?? key;
}

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const STATUS_TONE: Record<string, Tone> = {
  programado: 'info',
  atrasado: 'warning',
  em_voo: 'info',
  concluido: 'success',
  cancelado: 'danger',
  em_operacao: 'success',
  em_manutencao: 'warning',
  indisponivel: 'neutral',
  fora_de_servico: 'danger',
  comprado: 'warning',
  realizou_checkin: 'info',
  embarcou: 'success',
  no_show: 'danger',
  registrada: 'neutral',
  despachada: 'info',
  entregue: 'success',
  extraviada: 'danger',
  aberta: 'warning',
  encerrada: 'success',
};

export function statusTone(status: unknown): Tone {
  return STATUS_TONE[String(status)] ?? 'neutral';
}
