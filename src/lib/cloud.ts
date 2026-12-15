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

export async function saveCloudState(state: FinanceState): Promise<boolean> {
  try {
    const response = await fetch(ENDPOINT, options('PUT', { state }));
    if (!response.ok) return false;
    const payload = await response.json();
    return Boolean(payload?.ok);
  } catch {
    return false;
  }
}
