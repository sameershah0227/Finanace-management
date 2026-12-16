import type { FinanceState } from '../types';
import { AUTH_KEY } from './constants';

export { AUTH_KEY, DISPLAY_USER_ID, USER_ID_KEY } from './constants';

const KEY = 'my-finance-v2';
const LEGACY_KEY = 'my-finance-v1';
const DIRTY_KEY = 'my-finance-dirty';

export const defaultState: FinanceState = {
  accounts: { balance: 0 },
  personalMoney: { amount: 0, records: [] },
  transactions: [],
  siblingPayments: [],
  dailyNotes: [],
  auditEntries: [],
};

function toNum(value: unknown, fallback = 0) {
  const n = Number(value ?? fallback);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeState(raw: any): FinanceState {
  const tx = Array.isArray(raw?.transactions) ? raw.transactions : [];
  const sib = Array.isArray(raw?.siblingPayments) ? raw.siblingPayments : [];
  const rawBalance = raw?.accounts?.balance;
  const legacyCash = toNum(raw?.accounts?.cash, 0);
  const legacyBank = toNum(raw?.accounts?.bank, 0);
  const balance = rawBalance === undefined || rawBalance === null ? legacyCash + legacyBank : toNum(rawBalance, 0);
  return {
    accounts: {
      balance: Math.round(balance * 100) / 100,
    },
    personalMoney: {
      amount: toNum(raw?.personalMoney?.amount, 0),
      records: Array.isArray(raw?.personalMoney?.records) ? raw.personalMoney.records.map((r: any) => ({
        id: String(r.id ?? cryptoId()),
        date: String(r.date ?? ''),
        amount: toNum(r.amount, 0),
        direction: r.direction === 'in' ? 'in' : 'out',
        title: String(r.title ?? ''),
        description: String(r.description ?? ''),
        photoDataUrl: r.photoDataUrl ? String(r.photoDataUrl) : undefined,
        createdAt: String(r.createdAt ?? new Date().toISOString()),
        updatedAt: String(r.updatedAt ?? r.createdAt ?? new Date().toISOString()),
      })) : [],
    },
    transactions: tx.map((t: any) => ({
      id: String(t.id ?? cryptoId()),
      date: String(t.date ?? ''),
      type: t.type === 'income' ? 'income' : 'expense',
      amount: toNum(t.amount, 0),
      account: 'main' as const,
      category: (t.category ?? 'other') as FinanceState['transactions'][number]['category'],
      description: String(t.description ?? ''),
      itemName: String(t.itemName ?? ''),
      photoDataUrl: t.photoDataUrl ? String(t.photoDataUrl) : undefined,
      auditNote: String(t.auditNote ?? ''),
      createdAt: String(t.createdAt ?? new Date().toISOString()),
      updatedAt: String(t.updatedAt ?? t.createdAt ?? new Date().toISOString()),
    })),
    siblingPayments: sib.map((s: any) => ({
      id: String(s.id ?? cryptoId()),
      date: String(s.date ?? ''),
      person: (['AYAAN', 'SUHANA', 'LAIBA'].includes(s.person) ? s.person : 'AYAAN') as FinanceState['siblingPayments'][number]['person'],
      amount: toNum(s.amount, 0),
      given: Boolean(s.given),
      note: String(s.note ?? ''),
      createdAt: String(s.createdAt ?? new Date().toISOString()),
    })),
    dailyNotes: Array.isArray(raw?.dailyNotes)
      ? raw.dailyNotes.map((n: any) => ({
          id: String(n.id ?? cryptoId()),
          date: String(n.date ?? ''),
          title: String(n.title ?? ''),
          note: String(n.note ?? ''),
          createdAt: String(n.createdAt ?? new Date().toISOString()),
        }))
      : [],
    auditEntries: Array.isArray(raw?.auditEntries)
      ? raw.auditEntries.map((a: any) => ({
          id: String(a.id ?? cryptoId()),
          date: String(a.date ?? ''),
          title: String(a.title ?? ''),
          note: String(a.note ?? ''),
          amount: a.amount === undefined || a.amount === null || a.amount === '' ? undefined : toNum(a.amount, 0),
          scope: (a.scope === 'personal' || a.scope === 'other' ? a.scope : 'main') as FinanceState['auditEntries'][number]['scope'],
          createdAt: String(a.createdAt ?? new Date().toISOString()),
        }))
      : [],
  };
}

function cryptoId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function loadState(): FinanceState {
  if (typeof window === 'undefined') return defaultState;
  try {
    const raw = window.localStorage.getItem(KEY) ?? window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return defaultState;
    return normalizeState(JSON.parse(raw));
  } catch {
    return defaultState;
  }
}

function stripPhotos(state: FinanceState): FinanceState {
  return {
    ...state,
    transactions: state.transactions.map((t) => ({ ...t, photoDataUrl: undefined })),
    personalMoney: {
      ...state.personalMoney,
      records: state.personalMoney.records.map((r) => ({ ...r, photoDataUrl: undefined })),
    },
  };
}

export function saveState(state: FinanceState) {
  const json = JSON.stringify(state);
  try {
    window.localStorage.setItem(KEY, json);
    return;
  } catch {
    // Quota can be exceeded by base64 photos. Retry without photos so data still saves locally.
  }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(stripPhotos(state)));
  } catch {
    // Ignore localStorage quota errors; Appwrite/cloud save is the source of truth.
  }
}

export function isAuthed(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(AUTH_KEY) === '1';
}

export function setAuthed(v: boolean) {
  if (typeof window === 'undefined') return;
  if (v) window.localStorage.setItem(AUTH_KEY, '1');
  else window.localStorage.removeItem(AUTH_KEY);
}

export function markDirty(v: boolean) {
  if (typeof window === 'undefined') return;
  if (v) window.localStorage.setItem(DIRTY_KEY, '1');
  else window.localStorage.removeItem(DIRTY_KEY);
}

export function isDirty(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(DIRTY_KEY) === '1';
}
