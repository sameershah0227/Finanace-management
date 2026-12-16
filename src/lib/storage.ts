import type { FinanceState } from '../types';
import { AUTH_KEY } from './constants';

export { AUTH_KEY, DISPLAY_USER_ID, USER_ID_KEY } from './constants';

const KEY = 'my-finance-v2';
const LEGACY_KEY = 'my-finance-v1';

export const defaultState: FinanceState = {
  accounts: { cash: 0, bank: 0 },
  personalMoney: { amount: 0, records: [] },
  transactions: [],
  siblingPayments: [],
  dailyNotes: [],
  auditEntries: [],
};

export function normalizeState(raw: any): FinanceState {
  const tx = Array.isArray(raw?.transactions) ? raw.transactions : [];
  const sib = Array.isArray(raw?.siblingPayments) ? raw.siblingPayments : [];
  return {
    accounts: {
      cash: Number(raw?.accounts?.cash ?? 0) || 0,
      bank: Number(raw?.accounts?.bank ?? 0) || 0,
    },
    personalMoney: {
      amount: Number(raw?.personalMoney?.amount ?? 0) || 0,
      records: Array.isArray(raw?.personalMoney?.records) ? raw.personalMoney.records.map((r: any) => ({
        id: String(r.id ?? cryptoId()),
        date: String(r.date ?? ''),
        amount: Number(r.amount ?? 0) || 0,
        direction: r.direction === 'in' ? 'in' : 'out',
        title: String(r.title ?? ''),
        description: String(r.description ?? ''),
        photoDataUrl: typeof r.photoDataUrl === 'string' ? r.photoDataUrl : undefined,
        createdAt: String(r.createdAt ?? new Date().toISOString()),
        updatedAt: String(r.updatedAt ?? r.createdAt ?? new Date().toISOString()),
      })) : [],
    },
    transactions: tx.map((t: any) => ({
      id: String(t.id ?? cryptoId()),
      date: String(t.date ?? ''),
      type: t.type === 'income' ? 'income' : 'expense',
      amount: Number(t.amount ?? 0) || 0,
      account: t.account === 'bank' ? 'bank' : 'cash',
      category: t.category ?? 'other',
      description: String(t.description ?? ''),
      itemName: String(t.itemName ?? ''),
      photoDataUrl: typeof t.photoDataUrl === 'string' ? t.photoDataUrl : undefined,
      auditNote: String(t.auditNote ?? ''),
      createdAt: String(t.createdAt ?? new Date().toISOString()),
      updatedAt: String(t.updatedAt ?? t.createdAt ?? new Date().toISOString()),
    })),
    siblingPayments: sib.map((p: any) => ({
      id: String(p.id ?? cryptoId()),
      date: String(p.date ?? ''),
      person: p.person === 'SUHANA' ? 'SUHANA' : p.person === 'LAIBA' ? 'LAIBA' : 'AYAAN',
      amount: Number(p.amount ?? 0) || 0,
      given: Boolean(p.given),
      note: String(p.note ?? ''),
      createdAt: String(p.createdAt ?? new Date().toISOString()),
    })),
    dailyNotes: Array.isArray(raw?.dailyNotes) ? raw.dailyNotes.map((n: any) => ({
      id: String(n.id ?? cryptoId()),
      date: String(n.date ?? ''),
      title: String(n.title ?? ''),
      note: String(n.note ?? ''),
      createdAt: String(n.createdAt ?? new Date().toISOString()),
    })) : [],
    auditEntries: Array.isArray(raw?.auditEntries) ? raw.auditEntries.map((n: any) => ({
      id: String(n.id ?? cryptoId()),
      date: String(n.date ?? ''),
      title: String(n.title ?? ''),
      note: String(n.note ?? ''),
      amount: n.amount === undefined || n.amount === null || n.amount === '' ? undefined : Number(n.amount) || 0,
      createdAt: String(n.createdAt ?? new Date().toISOString()),
    })) : [],
  };
}

function cryptoId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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

export function saveState(state: FinanceState) {
  window.localStorage.setItem(KEY, JSON.stringify(state));
}

export function resetState() {
  window.localStorage.removeItem(KEY);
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
