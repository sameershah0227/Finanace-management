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

export type CloudSaveResult = { ok: true } | { ok: false; reason: string };

export async function loadCloudState(): Promise<{ ok: true; state: FinanceState | null } | { ok: false; reason: string }> {
  try {
    const response = await fetch(ENDPOINT, options('GET'));
    if (!response.ok) return { ok: false, reason: `load-http-${response.status}` };
    const payload = await response.json();
    if (!payload?.ok) return { ok: false, reason: payload?.reason || 'load-failed' };
    if (!payload?.state) return { ok: true, state: null };
    return { ok: true, state: normalizeState(payload.state) };
  } catch {
    return { ok: false, reason: 'network-error' };
  }
}

let lastSaved = '';
let saveQueue: Promise<CloudSaveResult> = Promise.resolve({ ok: true });

export function resetCloudSaveDedup() {
  lastSaved = '';
}

export function markCloudSynced(state: FinanceState) {
  lastSaved = JSON.stringify(normalizeState(state));
}

export function cloudHas(state: FinanceState) {
  return JSON.stringify(normalizeState(state)) === lastSaved;
}

export async function saveCloudState(state: FinanceState, force = false): Promise<CloudSaveResult> {
  const normalized = normalizeState(state);
  const serialized = JSON.stringify(normalized);
  if (!force && serialized === lastSaved) return { ok: true };
  lastSaved = serialized;

  saveQueue = saveQueue.catch(() => ({ ok: false as const, reason: 'previous-failed' })).then(async () => {
    try {
      const response = await fetch(ENDPOINT, options('PUT', { state: normalized }));
      if (!response.ok) {
        lastSaved = '';
        return { ok: false as const, reason: `http-${response.status}` };
      }
      const payload = await response.json().catch(() => null);
      const saved = Boolean(payload?.ok);
      if (!saved) {
        lastSaved = '';
        return { ok: false as const, reason: payload?.reason || 'save-rejected' };
      }
      return { ok: true as const };
    } catch {
      lastSaved = '';
      return { ok: false as const, reason: 'network-error' };
    }
  });
  return saveQueue;
}
