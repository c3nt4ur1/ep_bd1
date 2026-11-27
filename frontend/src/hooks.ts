import { useCallback, useEffect, useState } from 'react';
import { errorMessage, runQuery, type QueryParam } from './api';

export type QueryState<T> = {
  data: T[];
  loading: boolean;
  error: string;
  reload: () => void;
};

/**
 * Runs `query` whenever its parameters change. Pass `null` as the query to skip
 * the request (for example while a required filter is empty).
 */
export function useQuery<T extends object>(query: string | null, parameters: QueryParam[] = []): QueryState<T> {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(Boolean(query));
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const key = JSON.stringify(parameters);

  useEffect(() => {
    if (!query) {
      setData([]);
      setLoading(false);
      setError('');
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    runQuery<T>(query, JSON.parse(key) as QueryParam[])
      .then((rows) => {
        if (!cancelled) setData(rows);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setData([]);
          setError(errorMessage(requestError, 'Não foi possível carregar os dados.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, key, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, loading, error, reload };
}
