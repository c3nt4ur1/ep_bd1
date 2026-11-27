export type Row = Record<string, unknown>;
export type QueryParam = string | number | boolean | null;

/** Error returned by the API; `message` is the text to show to the user. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function callApi<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch {
    throw new ApiError('Não foi possível conectar à API.', 0);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof body?.message === 'string' && body.message
      ? body.message
      : `Erro ${response.status} ao consultar a API.`;
    throw new ApiError(message, response.status);
  }
  return body as T;
}

/**
 * Runs one of the queries registered in the backend
 * (`backend/src/main/resources/queries/<query>.sql`) and returns its rows.
 */
export async function runQuery<T extends object = Row>(
  query: string,
  parameters: QueryParam[] = [],
): Promise<T[]> {
  const body = await callApi<{ data?: unknown }>('/api/query', {
    method: 'POST',
    body: JSON.stringify({ query, parameters }),
  });
  return Array.isArray(body.data) ? (body.data as T[]) : [];
}

export async function checkHealth(): Promise<boolean> {
  try {
    await callApi('/api/health');
    return true;
  } catch {
    return false;
  }
}

export function errorMessage(error: unknown, fallback = 'Não foi possível completar a operação.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
