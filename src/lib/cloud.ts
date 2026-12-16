import type { FinanceState } from '../types';
import { normalizeState } from './storage';

const ENDPOINT = '/api/finance';

const options = (method?: 'GET' | 'PUT', body?: unknown): RequestInit => ({
  method,
  credentials: 'include',
  cache: 'no-store',
  ...(body === undefined ? {} : {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
});

export async function loadCloudState(): Promise<FinanceState | null> {
  try {
    const response = await fetch(ENDPOINT, options('GET'));
    if (!response.ok) return null;
    const payload = await response.json();
    if (!payload?.ok || !payload?.state) return null;
    return normalizeState(payload.state);
  } catch {
    return null;
  }
}

let lastSaved = '';
let saveQueue: Promise<boolean> = Promise.resolve(true);

export async function saveCloudState(state: FinanceState): Promise<boolean> {
  const normalized = normalizeState(state);
  const serialized = JSON.stringify(normalized);
  if (serialized === lastSaved) return true;
  lastSaved = serialized;

  saveQueue = saveQueue.catch(() => false).then(async () => {
    try {
      const response = await fetch(ENDPOINT, options('PUT', { state: normalized }));
      if (!response.ok) { lastSaved = ''; return false; }
      const payload = await response.json();
      const saved = Boolean(payload?.ok);
      if (!saved) lastSaved = '';
      return saved;
    } catch {
      lastSaved = '';
      return false;
    }
  });
  return saveQueue;
}
