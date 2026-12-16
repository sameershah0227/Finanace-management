'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bank,
  CalendarCheck,
  CaretRight,
  CheckCircle,
  Circle,
  ClockCounterClockwise,
  CurrencyCircleDollar,
  DotsThree,
  Eye,
  EyeSlash,
  FileText,
  FunnelSimple,
  House,
  ImageSquare,
  ListBullets,
  LockKey,
  MagnifyingGlass,
  NotePencil,
  PiggyBank,
  Plus,
  Receipt,
  ShieldCheck,
  SignOut,
  Trash,
  TrendDown,
  TrendUp,
  Wallet,
  X,
} from '@phosphor-icons/react';
import type { AuditEntry, AuditScope, DailyNote, FinanceState, PersonalMoneyRecord, SiblingName, SiblingPayment, Transaction, TxCategory, TxType } from '@/src/types';
import { CATEGORY_COLORS, CATEGORY_LABELS, SIBLINGS } from '@/src/types';
import { cn, fileToDataUrl, formatDate, formatDateLong, formatPKR, monthKey, monthLabel, todayISO, uid } from '@/src/lib/format';
import { DISPLAY_USER_ID, USER_ID_KEY, defaultState, isDirty, loadState, markDirty, normalizeState, saveState, setAuthed } from '@/src/lib/storage';
import { cloudHas, loadCloudState, markCloudSynced, resetCloudSaveDedup, saveCloudState } from '@/src/lib/cloud';
import PersonalMoneyPage from '@/src/components/PersonalMoneyPage';

type PageKey = 'dashboard' | 'daily' | 'transactions' | 'siblings' | 'audit' | 'personal' | 'accounts';

const NAV: { key: PageKey; label: string; icon: React.ElementType; hint: string }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: House, hint: 'Overview' },
  { key: 'daily', label: 'Daily Records', icon: ClockCounterClockwise, hint: 'Day by day updates' },
  { key: 'transactions', label: 'Transactions', icon: Receipt, hint: 'Statements & spending' },
  { key: 'siblings', label: 'Ayaan / Suhana / Laiba', icon: CalendarCheck, hint: 'Daily money checklist' },
  { key: 'audit', label: 'Audit Notes', icon: ShieldCheck, hint: 'Separate audit notes' },
  { key: 'personal', label: 'My Personal Money', icon: Wallet, hint: 'Separate personal amount' },
  { key: 'accounts', label: 'Balance', icon: Wallet, hint: 'Set your balance' },
];

const SHORT_NAV_LABEL: Record<PageKey, string> = {
  dashboard: 'Home',
  daily: 'Daily',
  transactions: 'Records',
  siblings: 'Family',
  audit: 'Audit',
  personal: 'Personal',
  accounts: 'Balance',
};

const MOBILE_NAV: PageKey[] = ['dashboard', 'transactions', 'siblings'];
const MORE_KEYS: PageKey[] = ['daily', 'audit', 'personal', 'accounts'];

const CATEGORIES: TxCategory[] = ['food', 'household', 'transport', 'bills', 'personal', 'health', 'shopping', 'siblings', 'salary', 'other'];
const micro = 'text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7C8790]';
const inputCls = 'w-full rounded-xl border border-[#DCE4E8] bg-white px-3 py-2.5 text-[13px] text-[#182126] outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/10 placeholder:text-[#A0AAB1]';

function Card({ title, subtitle, action, children, className }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border border-[#E3E8EC] bg-white p-5 shadow-card', className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold tracking-[-0.01em] text-[#182126]">{title}</h3>
          {subtitle ? <p className="mt-1 text-[11px] leading-relaxed text-[#7C8790]">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, detail, color, icon }: { label: string; value: string; detail: React.ReactNode; color: string; icon: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E3E8EC] bg-white p-5 shadow-card">
      <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: color }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={micro}>{label}</p>
          <p className="mt-2 truncate text-[28px] font-extrabold tracking-[-0.03em] text-[#182126]">{value}</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${color}14`, color }}>{icon}</span>
      </div>
      <div className="mt-3 text-[11px] text-[#7C8790]">{detail}</div>
    </div>
  );
}

function Pill({ tone, children }: { tone: 'green' | 'red' | 'blue' | 'amber' | 'gray' | 'pink' | 'teal' | 'purple'; children: React.ReactNode }) {
  const map = {
    green: 'bg-[#EAF8EE] text-[#1E7A45]',
    red: 'bg-[#FDECEC] text-[#C44B4B]',
    blue: 'bg-[#EAF2FF] text-[#2F6FDB]',
    amber: 'bg-[#FFF6DD] text-[#A96A00]',
    gray: 'bg-[#F1F4F6] text-[#66727B]',
    pink: 'bg-[#FDECF3] text-[#C44E86]',
    teal: 'bg-[#E8F7F5] text-[#0F766E]',
    purple: 'bg-[#F1EBFF] text-[#6D3BC7]',
  } as const;
  return <span className={cn('inline-flex rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.08em]', map[tone])}>{children}</span>;
}

function Empty({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#D7DFE4] bg-[#FAFBFC] px-4 py-10 text-center">
      <p className="text-[12px] leading-relaxed text-[#7C8790]">{text}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

function Modal({ title, subtitle, onClose, children, wide }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142126]/40 px-4 py-6 backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={cn('max-h-[calc(100vh-48px)] w-full overflow-y-auto rounded-3xl border border-[#E3E8EC] bg-white p-6 shadow-soft', wide ? 'max-w-3xl' : 'max-w-xl')}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className={micro}>My Finance</p>
            <h2 className="mt-1 text-xl font-bold tracking-[-0.02em] text-[#182126]">{title}</h2>
            {subtitle ? <p className="mt-1 text-[12px] text-[#7C8790]">{subtitle}</p> : null}
          </div>
          <button type="button" onClick={onClose} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#DEE5E9] text-[#66727B] hover:bg-[#F7F9FA] hover:text-[#182126]"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function BalanceHero({ total, monthSpend, monthIncome, monthCount, onQuickAdd }: { total: number; monthSpend: number; monthIncome: number; monthCount: number; onQuickAdd: (type: TxType) => void }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-[#173B3A] px-5 py-5 text-white shadow-card sm:px-6 sm:py-6">
      <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[#B7F36A]/[0.08]" />
      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">Main balance</p>
            <p className="mt-2 text-[36px] font-extrabold leading-none tracking-[-0.035em] tabular-nums sm:text-[44px]">{formatPKR(total)}</p>
            <p className="mt-2 text-[11px] text-white/55">Available money (can go negative if you overspend)</p>
          </div>
          <button type="button" onClick={() => onQuickAdd('expense')} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#B7F36A] px-4 py-3 text-[12px] font-bold text-[#173B3A] transition hover:bg-[#C8F98B]">
            <Plus className="h-4 w-4" weight="bold" /> Add record
          </button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">Money in (month)</p>
            <p className="mt-1 text-[15px] font-bold tabular-nums text-[#B7F36A] sm:text-lg">{formatPKR(monthIncome)}</p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">Money out (month)</p>
            <p className="mt-1 text-[15px] font-bold tabular-nums sm:text-lg">{formatPKR(monthSpend)}</p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">Records this month</p>
            <p className="mt-1 text-[15px] font-bold tabular-nums sm:text-lg">{monthCount}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function QuickTile({ icon, label, onClick, tone }: { icon: React.ReactNode; label: string; onClick: () => void; tone: 'green' | 'teal' | 'amber' | 'violet' }) {
  const tones = {
    green: 'bg-[#EAF8EE] text-[#1E7A45]',
    teal: 'bg-[#E8F7F5] text-[#0F766E]',
    amber: 'bg-[#FFF3E6] text-[#C96A00]',
    violet: 'bg-[#F1EBFF] text-[#6D3BC7]',
  } as const;
  return (
    <button type="button" onClick={onClick} className="flex min-h-[74px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-[#E3E8EC] bg-white px-1 py-3 text-center shadow-card transition hover:-translate-y-0.5 hover:border-[#BFDAD6] hover:shadow-soft active:translate-y-0">
      <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tones[tone])}>{icon}</span>
      <span className="text-[11px] font-semibold leading-tight text-[#334049]">{label}</span>
    </button>
  );
}

function MiniTxRow({ tx, onPreviewPhoto }: { tx: Transaction; onPreviewPhoto: (src: string) => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#EDF1F3] bg-[#FCFDFD] px-3 py-3">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', tx.type === 'income' ? 'bg-[#EAF8EE] text-[#1E7A45]' : 'bg-[#FFF3E6] text-[#D96A00]')}>
        {tx.type === 'income' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-[#182126]">{tx.itemName || tx.description || CATEGORY_LABELS[tx.category]}</p>
        <p className="truncate text-[11px] text-[#7C8790]">{formatDate(tx.date)} · {CATEGORY_LABELS[tx.category]}</p>
      </div>
      {tx.photoDataUrl ? <button type="button" onClick={() => onPreviewPhoto(tx.photoDataUrl!)} className="cursor-pointer rounded-lg border border-[#E3E8EC] p-2 text-[#66727B] hover:bg-white" aria-label="View attached photo"><ImageSquare className="h-4 w-4" /></button> : null}
      <p className={cn('tabular-nums text-[13px] font-bold whitespace-nowrap', tx.type === 'income' ? 'text-[#1E7A45]' : 'text-[#182126]')}>{tx.type === 'income' ? '+' : '-'}{formatPKR(tx.amount)}</p>
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: () => Promise<void> }) {
  const [userId, setUserId] = useState(DISPLAY_USER_ID);
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try { setUserId(window.localStorage.getItem(USER_ID_KEY) || DISPLAY_USER_ID); } catch { /* use default */ }
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userId.trim(), pass }),
      });
      const payload = await response.json().catch(() => ({ ok: false }));
      if (!payload?.ok) {
        setError(payload?.reason === 'not-configured'
          ? 'Login is not configured yet. Ask the owner to add the server environment variables.'
          : 'Incorrect user ID or password.');
        return;
      }
      try { window.localStorage.setItem(USER_ID_KEY, userId.trim() || DISPLAY_USER_ID); } catch { /* ignore */ }
      setAuthed(true);
      await onLogin();
    } catch {
      setError('Sign in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6F8] px-4 py-10">
      <div className="mx-auto grid min-h-[calc(100vh-80px)] max-w-5xl items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="px-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D7E6E4] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0F766E] shadow-sm">
            <ShieldCheck className="h-4 w-4" weight="fill" /> Secure personal finance space
          </div>
          <h1 className="mt-6 max-w-xl text-4xl font-extrabold tracking-[-0.04em] text-[#182126] sm:text-5xl">
            Your money. Your records. <span className="text-[#0F766E]">All in one place.</span>
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-7 text-[#66727B]">
            Track cash and bank balances, save daily statements, keep purchase details and photos, and manage Ayaan, Suhana, and Laiba's daily money in a private dashboard.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { icon: <Wallet className="h-4 w-4" />, text: 'Main balance tracking' },
              { icon: <Receipt className="h-4 w-4" />, text: 'Daily statements & photos' },
              { icon: <ShieldCheck className="h-4 w-4" />, text: 'Separate audit notes' },
            ].map((f) => (
              <div key={f.text} className="rounded-2xl border border-[#E3E8EC] bg-white px-4 py-4 shadow-card">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F7F5] text-[#0F766E]">{f.icon}</div>
                <p className="mt-3 text-[12px] font-medium leading-5 text-[#445057]">{f.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[28px] border border-[#E3E8EC] bg-white p-7 shadow-soft sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-sm">
              <PiggyBank className="h-6 w-6" weight="fill" />
            </span>
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#182126]">My Finance</p>
              <p className="text-[11px] text-[#7C8790]">Sign in to continue</p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className={`${micro} mb-1.5 block`} htmlFor="login-id">User ID</label>
              <input id="login-id" value={userId} onChange={(e) => setUserId(e.target.value)} className={inputCls} placeholder="Enter user ID" autoComplete="username" />
              <p className="mt-1.5 text-[11px] text-[#7C8790]">Saved on this device, so you only need your password next time.</p>
            </div>
            <div>
              <label className={`${micro} mb-1.5 block`} htmlFor="login-pass">Password</label>
              <div className="relative">
                <input id="login-pass" type={show ? 'text' : 'password'} value={pass} onChange={(e) => setPass(e.target.value)} className={`${inputCls} pr-11`} placeholder="Enter password" autoComplete="current-password" />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#7C8790] hover:bg-[#F5F7F8] hover:text-[#182126]" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error ? <p className="rounded-xl bg-[#FDECEC] px-3 py-2.5 text-[12px] text-[#C44B4B]">{error}</p> : null}
            <button type="submit" disabled={busy} className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-3 text-[13px] font-bold text-white transition hover:bg-[#115E59] disabled:cursor-wait disabled:opacity-70">
              <LockKey className="h-4 w-4" weight="bold" /> {busy ? 'Signing inâ€¦' : 'Sign in'}
            </button>
          </form>
          <p className="mt-5 text-[11px] leading-relaxed text-[#8A949C]">This login protects your finance dashboard on this device.</p>
        </div>
      </div>
    </div>
  );
}


export default function FinanceApp() {
  const [authed, setAuthedState] = useState(false);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<FinanceState>(defaultState);
  const [page, setPage] = useState<PageKey>('dashboard');
  const [txModal, setTxModal] = useState<{ open: boolean; edit?: Transaction | null; type?: TxType }>({ open: false });
  const [sibModal, setSibModal] = useState(false);
  const [dailyModal, setDailyModal] = useState(false);
  const [auditModal, setAuditModal] = useState(false);
  const [personalAddOpen, setPersonalAddOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'local' | 'saving' | 'synced' | 'error'>('local');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const stateRef = useRef(state);
  const retryRef = useRef<number | null>(null);
  useEffect(() => { stateRef.current = state; }, [state]);

  const pushCloud = useCallback(async (next: FinanceState, force = false) => {
    setCloudStatus('saving');
    setCloudError(null);
    const result = await saveCloudState(next, force);
    if (result.ok) {
      markDirty(false);
      setCloudStatus('synced');
      setCloudError(null);
      return true;
    }
    markDirty(true);
    setCloudStatus('error');
    setCloudError(result.reason === 'network-error'
      ? 'No internet connection. Changes are saved on this device and will sync when online.'
      : `Sync failed (${result.reason}). Changes are saved on this device.`);
    return false;
  }, []);

  const hydrateCloud = useCallback(async (initial: FinanceState) => {
    setCloudReady(false);
    setCloudStatus('saving');
    const cloud = await loadCloudState();
    const localDirty = isDirty();

    if (!cloud.ok) {
      // Could not reach cloud. Keep local data and mark as error so user knows.
      markDirty(true);
      setCloudStatus('error');
      setCloudError('Could not connect to Appwrite. Showing your local data. Changes will sync when connection is back.');
      setCloudReady(true);
      return;
    }

    if (cloud.state) {
      if (localDirty) {
        // Local has unsynced changes; push local to cloud (local wins).
        setCloudReady(true);
        await pushCloud(initial, true);
        return;
      }
      markCloudSynced(cloud.state);
      setState(cloud.state);
      saveState(cloud.state);
      markDirty(false);
      setCloudStatus('synced');
      setCloudError(null);
    } else {
      // No cloud state yet; upload local.
      setCloudReady(true);
      await pushCloud(initial, true);
      return;
    }
    setCloudReady(true);
  }, [pushCloud]);

  const verifySession = useCallback(async (initial: FinanceState) => {
    try {
      const response = await fetch('/api/session', { cache: 'no-store' });
      const payload = await response.json().catch(() => ({ ok: false }));
      if (!payload?.ok) {
        setAuthed(false);
        setAuthedState(false);
        setCloudReady(false);
        setCloudStatus('local');
        return;
      }
      setAuthed(true);
      setAuthedState(true);
      await hydrateCloud(initial);
    } catch {
      setAuthed(false);
      setAuthedState(false);
      setCloudReady(false);
      setCloudStatus('local');
    }
  }, [hydrateCloud]);

  useEffect(() => {
    const initial = loadState();
    setState(initial);
    setReady(true);
    void verifySession(initial);
  }, [verifySession]);

  useEffect(() => {
    if (!ready) return;
    saveState(state);
    if (!cloudReady) return;
    if (cloudHas(state)) {
      markDirty(false);
      setCloudStatus('synced');
      setCloudError(null);
      return;
    }
    markDirty(true); // mark before attempt so phone close/crash doesn't lose unsynced changes
    setCloudStatus('saving');
    setCloudError(null);
    if (retryRef.current) window.clearTimeout(retryRef.current);
    const timer = window.setTimeout(async () => {
      const ok = await pushCloud(state);
      if (!ok) {
        // auto-retry once after 4s
        retryRef.current = window.setTimeout(() => { void pushCloud(stateRef.current, true); }, 4000);
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [state, ready, cloudReady, pushCloud]);

  useEffect(() => {
    if (!ready || !cloudReady) return;
    const retry = () => {
      if (isDirty()) void pushCloud(stateRef.current, true);
    };
    window.addEventListener('online', retry);
    const onVis = () => { if (document.visibilityState === 'visible') retry(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ready, cloudReady, pushCloud]);

  useEffect(() => {
    if (!ready) return;
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  }, [page, ready]);

  const today = todayISO();

  const totals = useMemo(() => {
    const income = state.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = state.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { total: state.accounts.balance, income, expense, net: income - expense };
  }, [state]);

  const thisMonth = useMemo(() => {
    const mk = monthKey(today);
    const items = state.transactions.filter((t) => monthKey(t.date) === mk);
    const income = items.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = items.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense, count: items.length, key: mk };
  }, [state.transactions, today]);

  const recent = useMemo(() => [...state.transactions].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 8), [state.transactions]);

  const todayTx = useMemo(() => state.transactions.filter((t) => t.date === today).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)), [state.transactions, today]);

  const addOrUpdateTransaction = (payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }, adjustBalance: boolean, previous?: Transaction | null) => {
    setState((prev) => {
      let balance = prev.accounts.balance;
      if (!payload.id && adjustBalance) {
        const delta = payload.type === 'income' ? payload.amount : -payload.amount;
        balance = Math.round((balance + delta) * 100) / 100;
      }
      const nextPayload = { ...payload, account: 'main' as const };
      if (payload.id) {
        const txs = prev.transactions.map((t) => t.id === payload.id ? { ...t, ...nextPayload, updatedAt: new Date().toISOString() } : t);
        return { ...prev, accounts: { balance }, transactions: txs };
      }
      const tx: Transaction = { ...nextPayload, id: uid(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      return { ...prev, accounts: { balance }, transactions: [tx, ...prev.transactions] };
    });
  };

  const deleteTransaction = (id: string) => {
    setState((prev) => {
      const tx = prev.transactions.find((t) => t.id === id);
      if (!tx) return prev;
      // Reverse the transaction effect on balance so totals stay correct.
      const delta = tx.type === 'income' ? -tx.amount : tx.amount;
      const balance = Math.round((prev.accounts.balance + delta) * 100) / 100;
      return { ...prev, accounts: { balance }, transactions: prev.transactions.filter((t) => t.id !== id) };
    });
  };

  const setMainBalance = (value: number) => {
    setState((prev) => ({ ...prev, accounts: { balance: Math.round(value * 100) / 100 } }));
  };
  const adjustMainBalance = (delta: number) => {
    setState((prev) => ({ ...prev, accounts: { balance: Math.round((prev.accounts.balance + delta) * 100) / 100 } }));
  };

  const upsertSiblingPayment = (entry: Omit<SiblingPayment, 'id' | 'createdAt'> & { id?: string }) => {
    setState((prev) => {
      const idx = prev.siblingPayments.findIndex((p) => p.date === entry.date && p.person === entry.person);
      if (idx >= 0) {
        const next = [...prev.siblingPayments];
        next[idx] = { ...next[idx], ...entry, amount: Math.round((Number(entry.amount) || 0) * 100) / 100 };
        return { ...prev, siblingPayments: next };
      }
      const row: SiblingPayment = { id: uid(), createdAt: new Date().toISOString(), date: entry.date, person: entry.person, amount: Math.round((Number(entry.amount) || 0) * 100) / 100, given: entry.given, note: entry.note };
      return { ...prev, siblingPayments: [row, ...prev.siblingPayments] };
    });
  };
  const toggleSiblingGiven = (person: SiblingName, date: string, defaultAmount: number) => {
    setState((prev) => {
      const idx = prev.siblingPayments.findIndex((p) => p.date === date && p.person === person);
      if (idx >= 0) {
        const next = [...prev.siblingPayments];
        next[idx] = { ...next[idx], given: !next[idx].given };
        return { ...prev, siblingPayments: next };
      }
      return { ...prev, siblingPayments: [{ id: uid(), date, person, amount: defaultAmount, given: true, note: '', createdAt: new Date().toISOString() }, ...prev.siblingPayments] };
    });
  };
  const deleteSiblingPayment = (id: string) => setState((prev) => ({ ...prev, siblingPayments: prev.siblingPayments.filter((p) => p.id !== id) }));

  const addDailyNote = (entry: Omit<DailyNote, 'id' | 'createdAt'>) => {
    setState((prev) => ({ ...prev, dailyNotes: [{ ...entry, id: uid(), createdAt: new Date().toISOString() }, ...prev.dailyNotes] }));
  };
  const deleteDailyNote = (id: string) => setState((prev) => ({ ...prev, dailyNotes: prev.dailyNotes.filter((n) => n.id !== id) }));

  const addAuditEntry = (entry: Omit<AuditEntry, 'id' | 'createdAt'>) => {
    setState((prev) => ({ ...prev, auditEntries: [{ ...entry, id: uid(), createdAt: new Date().toISOString() }, ...prev.auditEntries] }));
  };
  const deleteAuditEntry = (id: string) => setState((prev) => ({ ...prev, auditEntries: prev.auditEntries.filter((n) => n.id !== id) }));

  const setPersonalAmount = (value: number) => {
    setState((prev) => ({
      ...prev,
      personalMoney: { ...prev.personalMoney, amount: Math.max(0, Math.round(value * 100) / 100) },
    }));
  };
  const adjustPersonalAmount = (delta: number) => {
    setState((prev) => ({
      ...prev,
      personalMoney: {
        ...prev.personalMoney,
        amount: Math.max(0, Math.round((prev.personalMoney.amount + delta) * 100) / 100),
      },
    }));
  };
  const addPersonalMoneyRecord = (record: Omit<PersonalMoneyRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    setState((prev) => {
      const now = new Date().toISOString();
      const row: PersonalMoneyRecord = { ...record, id: uid(), createdAt: now, updatedAt: now };
      return { ...prev, personalMoney: { ...prev.personalMoney, records: [row, ...prev.personalMoney.records] } };
    });
  };
  const deletePersonalMoneyRecord = (id: string) => {
    setState((prev) => ({
      ...prev,
      personalMoney: { ...prev.personalMoney, records: prev.personalMoney.records.filter((r) => r.id !== id) },
    }));
  };

  const goTo = (next: PageKey) => {
    setMoreOpen(false);
    setPage(next);
  };

  const openQuickAdd = (type: TxType = 'expense') => {
    setMoreOpen(false);
    if (page === 'siblings') { setSibModal(true); return; }
    if (page === 'audit') { setAuditModal(true); return; }
    if (page === 'personal') { setPersonalAddOpen(true); return; }
    setTxModal({ open: true, edit: null, type });
  };

  const logout = () => {
    void fetch('/api/logout', { method: 'POST' });
    setMoreOpen(false);
    setAuthed(false);
    setAuthedState(false);
    setCloudReady(false);
    setCloudStatus('local');
  };
  const resetAll = () => { if (window.confirm('Reset all finance data from this browser?')) setState(defaultState); };

  if (!ready) return <div className="min-h-screen bg-[#F3F6F8]" />;
  if (!authed) return <LoginScreen onLogin={async () => { setAuthedState(true); await hydrateCloud(state); }} />;

  const pageMeta: Record<PageKey, { title: string; subtitle: string }> = {
    dashboard: { title: 'Finance overview', subtitle: 'Your balances, today\'s activity, and quick actions.' },
    daily: { title: 'Daily records', subtitle: 'Day-by-day statement updates saved with dates.' },
    transactions: { title: 'Transactions', subtitle: 'All money in/out records with details and photos.' },
    siblings: { title: 'Ayaan, Suhana & Laiba', subtitle: 'Daily money checklist and history.' },
    audit: { title: 'Audit notes', subtitle: 'Separate notes for audit and purchase checks.' },
    personal: { title: 'My Personal Money', subtitle: 'A separate amount audited only here, outside total balance.' },
    accounts: { title: 'Balance', subtitle: 'Set and adjust your main balance.' },
  };
  const meta = pageMeta[page];

  return (
    <div className="min-h-screen bg-[#F3F6F8] text-[#182126]">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="hidden shrink-0 bg-[#173B3A] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[270px] lg:flex-col">
          <div className="flex items-center gap-3 px-5 py-5 lg:py-7">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#B7F36A] text-[#173B3A]">
              <PiggyBank className="h-5 w-5" weight="fill" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold uppercase tracking-[0.14em]">My Finance</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/45">Personal manager</p>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:mt-2 lg:flex-1 lg:flex-col lg:overflow-visible lg:px-3 lg:pb-0">
            <p className={`${micro} hidden px-3 pb-2 text-white/35 lg:block`}>Workspace</p>
            {NAV.map(({ key, label, icon: Icon }) => (
              <button key={key} type="button" onClick={() => goTo(key)} aria-current={page === key ? 'page' : undefined} className={cn('relative flex shrink-0 cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left text-[13px] font-medium transition-colors', page === key ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white/95')}>
                {page === key ? <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r bg-[#B7F36A]" /> : null}
                <Icon className={cn('h-4.5 w-4.5 shrink-0', page === key && 'text-[#B7F36A]')} />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            ))}
          </nav>
          <div className="hidden border-t border-white/10 px-5 py-4 lg:block">
            <div className="rounded-xl bg-white/5 px-3 py-3">
              <p className="text-[11px] text-white/70">Signed in as</p>
              <p className="mt-0.5 font-mono text-[11px] text-white/45">{DISPLAY_USER_ID}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={logout} className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-white/80 hover:bg-white/15">
                <SignOut className="h-3.5 w-3.5" /> Logout
              </button>
              <button type="button" onClick={resetAll} className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F06A6A]/15 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#ffb8b8] hover:bg-[#F06A6A]/25">
                <Trash className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 border-b border-[#E3E8EC] bg-[#F3F6F8]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:pt-0">
            <div className="mx-auto flex max-w-[1600px] items-center gap-2 px-4 pb-3 sm:gap-3 sm:px-7 sm:py-4 lg:px-9">
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-xl font-extrabold tracking-[-0.03em] text-[#182126] sm:text-2xl">{meta.title}</h1>
                <p className="mt-1 hidden text-[12px] text-[#7C8790] sm:block">{formatDateLong(today)} Â· {meta.subtitle}</p>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#7C8790] sm:hidden">
                  <span>{formatDate(today)}</span>
                  <span className="h-0.5 w-0.5 rounded-full bg-[#B2BBC1]" />
                  <span className={cn('h-1.5 w-1.5 rounded-full', cloudStatus === 'synced' ? 'bg-[#2E9B5A]' : cloudStatus === 'saving' ? 'bg-[#E08A00]' : cloudStatus === 'error' ? 'bg-[#D64545]' : 'bg-[#A0AAB1]')} />
                  <span className={cn('font-semibold', cloudStatus === 'error' ? 'text-[#C44B4B]' : '')}>{cloudStatus === 'synced' ? 'Synced' : cloudStatus === 'saving' ? 'Saving' : cloudStatus === 'error' ? 'Sync error' : 'On device'}</span>
                  {cloudStatus === 'error' ? <button type="button" onClick={() => void pushCloud(stateRef.current, true)} className="ml-1 underline font-semibold text-[#C44B4B]">Retry</button> : null}
                </div>
                <div className="mt-1.5 hidden items-center gap-1.5 sm:inline-flex">
                  <span className={cn('h-1.5 w-1.5 rounded-full', cloudStatus === 'synced' ? 'bg-[#2E9B5A]' : cloudStatus === 'saving' ? 'bg-[#E08A00]' : cloudStatus === 'error' ? 'bg-[#D64545]' : 'bg-[#A0AAB1]')} />
                  <span className={cn('text-[10px] font-semibold', cloudStatus === 'error' ? 'text-[#C44B4B]' : 'text-[#7C8790]')}>
                    {cloudStatus === 'synced' ? 'Appwrite synced' : cloudStatus === 'saving' ? 'Saving to Appwrite' : cloudStatus === 'error' ? 'Sync error (not saved to Appwrite)' : 'Saved on this device'}
                  </span>
                  {cloudStatus === 'error' ? <button type="button" onClick={() => void pushCloud(stateRef.current, true)} className="text-[10px] font-bold underline text-[#C44B4B]">Retry now</button> : null}
                </div>
              </div>
              {page === 'personal' ? (
                <div className="hidden items-center gap-3 rounded-2xl border border-[#DED5F0] bg-white px-4 py-2.5 shadow-card md:flex">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1EBFF] text-[#6D3BC7]"><Wallet className="h-5 w-5" /></span>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#7C8790]">Personal money</p>
                    <p className="text-sm font-extrabold tabular-nums text-[#182126]">{formatPKR(state.personalMoney.amount)}</p>
                  </div>
                </div>
              ) : page === 'dashboard' ? null : (
                <div className="hidden items-center gap-3 rounded-2xl border border-[#E3E8EC] bg-white px-4 py-2.5 shadow-card md:flex">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F7F5] text-[#0F766E]"><CurrencyCircleDollar className="h-5 w-5" /></span>
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#7C8790]">Total balance</p>
                    <p className="text-sm font-extrabold tabular-nums text-[#182126]">{formatPKR(totals.total)}</p>
                  </div>
                </div>
              )}
              <button type="button" onClick={() => openQuickAdd()} className="hidden cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-3 text-[12px] font-bold text-white shadow-sm transition hover:bg-[#115E59] sm:inline-flex">
                <Plus className="h-4 w-4" weight="bold" /> Add record
              </button>
              <button type="button" onClick={logout} className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#DEE5E9] bg-white text-[#66727B] hover:bg-[#FAFBFC] lg:inline-flex" aria-label="Logout"><SignOut className="h-4 w-4" /></button>
            </div>
          </header>

          <div className="mx-auto max-w-[1600px] p-4 pb-28 sm:p-7 lg:p-9 lg:pb-9">
            {cloudStatus === 'error' && cloudError ? (
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#F2D6D6] bg-[#FDECEC] px-4 py-3 text-[12px] text-[#B83D3D]">
                <div className="min-w-0">
                  <p className="font-bold">Not synced to Appwrite</p>
                  <p className="mt-0.5 text-[#C44B4B]">{cloudError}</p>
                </div>
                <button type="button" onClick={() => void pushCloud(stateRef.current, true)} className="shrink-0 cursor-pointer rounded-xl bg-white px-3 py-2 text-[11px] font-bold text-[#B83D3D] border border-[#F2CACA] hover:bg-[#FFF7F7]">Retry sync</button>
              </div>
            ) : null}
            {page === 'dashboard' && <DashboardPage state={state} totals={totals} thisMonth={thisMonth} recent={recent} today={today} todayTx={todayTx} onGo={goTo} onQuickAdd={openQuickAdd} onToggleSibling={toggleSiblingGiven} onPreviewPhoto={setPhotoPreview} />}
            {page === 'daily' && <DailyRecordsPage state={state} today={today} onAddNote={() => setDailyModal(true)} onDeleteNote={deleteDailyNote} onPreviewPhoto={setPhotoPreview} />}
            {page === 'transactions' && <TransactionsPage transactions={state.transactions} onAdd={() => openQuickAdd()} onEdit={(t) => setTxModal({ open: true, edit: t })} onDelete={deleteTransaction} onPreviewPhoto={setPhotoPreview} />}
            {page === 'siblings' && <SiblingsPage payments={state.siblingPayments} today={today} onToggle={toggleSiblingGiven} onUpsert={upsertSiblingPayment} onDelete={deleteSiblingPayment} onOpenAdd={() => setSibModal(true)} />}
            {page === 'audit' && <AuditPage entries={state.auditEntries} transactions={state.transactions} onAdd={() => setAuditModal(true)} onDelete={deleteAuditEntry} onPreviewPhoto={setPhotoPreview} />}
            {page === 'personal' && <PersonalMoneyPage personalMoney={state.personalMoney} addOpen={personalAddOpen} onOpenAdd={() => setPersonalAddOpen(true)} onCloseAdd={() => setPersonalAddOpen(false)} onSetAmount={setPersonalAmount} onAdjustAmount={adjustPersonalAmount} onAddRecord={addPersonalMoneyRecord} onDeleteRecord={deletePersonalMoneyRecord} onPreviewPhoto={setPhotoPreview} />}
            {page === 'accounts' && <AccountsPage balance={state.accounts.balance} totals={totals} onSet={setMainBalance} onAdjust={adjustMainBalance} />}
          </div>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E3E8EC] bg-white/95 backdrop-blur-md lg:hidden" aria-label="Main navigation">
        <div className="safe-bottom mx-auto grid max-w-[520px] grid-cols-5 items-end gap-1 px-2">
          {MOBILE_NAV.slice(0, 2).map((key) => {
            const item = NAV.find((n) => n.key === key)!;
            const Icon = item.icon;
            return (
              <button key={key} type="button" onClick={() => goTo(key)} aria-current={page === key ? 'page' : undefined} className={cn('flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold transition-colors', page === key ? 'bg-[#E8F7F5] text-[#0F766E]' : 'text-[#7C8790]')}>
                <Icon className="h-5 w-5" weight={page === key ? 'fill' : undefined} />
                <span>{SHORT_NAV_LABEL[key]}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => openQuickAdd()} className="flex min-h-[64px] flex-col items-center justify-center gap-1 text-[10px] font-semibold text-[#0F766E]" aria-label="Quick add">
            <span className="-mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-soft ring-4 ring-white">
              <Plus className="h-6 w-6" weight="bold" />
            </span>
            <span>Add</span>
          </button>
          {MOBILE_NAV.slice(2).map((key) => {
            const item = NAV.find((n) => n.key === key)!;
            const Icon = item.icon;
            return (
              <button key={key} type="button" onClick={() => goTo(key)} aria-current={page === key ? 'page' : undefined} className={cn('flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold transition-colors', page === key ? 'bg-[#E8F7F5] text-[#0F766E]' : 'text-[#7C8790]')}>
                <Icon className="h-5 w-5" weight={page === key ? 'fill' : undefined} />
                <span>{SHORT_NAV_LABEL[key]}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen} className={cn('flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold transition-colors', MORE_KEYS.includes(page) ? 'bg-[#E8F7F5] text-[#0F766E]' : 'text-[#7C8790]')}>
            <DotsThree className="h-5 w-5" weight="bold" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {moreOpen ? (
        <div className="fixed inset-0 z-40 flex items-end bg-[#142126]/40 backdrop-blur-[2px] lg:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) setMoreOpen(false); }}>
          <div className="safe-bottom w-full rounded-t-3xl border-t border-[#E3E8EC] bg-white px-4 pb-4 pt-3 shadow-soft">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D7DFE4]" />
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold tracking-[-0.02em] text-[#182126]">More</h2>
                <p className="mt-0.5 text-[11px] text-[#7C8790]">Everything else in one place</p>
              </div>
              <button type="button" onClick={() => setMoreOpen(false)} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#DEE5E9] text-[#66727B]" aria-label="Close menu"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid gap-2">
              {MORE_KEYS.map((key) => {
                const item = NAV.find((n) => n.key === key)!;
                const Icon = item.icon;
                return (
                  <button key={key} type="button" onClick={() => goTo(key)} className="flex min-h-[58px] cursor-pointer items-center gap-3 rounded-2xl border border-[#E8ECEF] bg-[#FCFDFD] px-4 text-left">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F7F5] text-[#0F766E]"><Icon className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-[#182126]">{item.label}</span>
                      <span className="block text-[11px] text-[#7C8790]">{item.hint}</span>
                    </span>
                    <CaretRight className="h-4 w-4 text-[#9AA5AD]" />
                  </button>
                );
              })}
              <button type="button" onClick={logout} className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#F1D9D9] bg-[#FDECEC] px-4 text-[12px] font-bold text-[#C44B4B]">
                <SignOut className="h-4 w-4" /> Log out
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {txModal.open && <TransactionModal edit={txModal.edit || null} initialType={txModal.type} currentBalance={state.accounts.balance} onClose={() => setTxModal({ open: false })} onSave={(payload, adjust) => { addOrUpdateTransaction(payload, adjust, txModal.edit || null); setTxModal({ open: false }); }} />}
      {sibModal && <SiblingModal today={today} onClose={() => setSibModal(false)} onSave={(entry) => { upsertSiblingPayment(entry); setSibModal(false); }} />}
      {dailyModal && <DailyNoteModal today={today} onClose={() => setDailyModal(false)} onSave={(entry) => { addDailyNote(entry); setDailyModal(false); }} />}
      {auditModal && <AuditModal today={today} onClose={() => setAuditModal(false)} onSave={(entry) => { addAuditEntry(entry); setAuditModal(false); }} />}
      {photoPreview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#142126]/70 p-5" onMouseDown={(e) => { if (e.target === e.currentTarget) setPhotoPreview(null); }}>
          <div className="max-w-4xl">
            <div className="mb-3 flex justify-end"><button type="button" onClick={() => setPhotoPreview(null)} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-[12px] font-semibold text-white hover:bg-white/20"><X className="h-4 w-4" /> Close</button></div>
            <img src={photoPreview} alt="Purchase" className="max-h-[80vh] w-auto rounded-2xl border border-white/10 bg-white object-contain shadow-2xl" />
          </div>
        </div>
      )}
    </div>
  );
}


function DashboardPage({ state, totals, thisMonth, recent, today, todayTx, onGo, onQuickAdd, onToggleSibling, onPreviewPhoto }: { state: FinanceState; totals: any; thisMonth: any; recent: Transaction[]; today: string; todayTx: Transaction[]; onGo: (p: PageKey) => void; onQuickAdd: (type?: TxType) => void; onToggleSibling: (person: SiblingName, date: string, defaultAmount: number) => void; onPreviewPhoto: (src: string) => void; }) {
  const todaySpent = todayTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const todayIn = todayTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  return (
    <div className="space-y-5">
      <BalanceHero
        total={totals.total}
        monthSpend={thisMonth.expense}
        monthIncome={thisMonth.income}
        monthCount={thisMonth.count}
        onQuickAdd={onQuickAdd}
      />

      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        <QuickTile icon={<ArrowUpRight className="h-5 w-5" />} label="Money in" tone="green" onClick={() => onQuickAdd('income')} />
        <QuickTile icon={<ArrowDownRight className="h-5 w-5" />} label="Money out" tone="amber" onClick={() => onQuickAdd('expense')} />
        <QuickTile icon={<CalendarCheck className="h-5 w-5" />} label="Family" tone="teal" onClick={() => onGo('siblings')} />
        <QuickTile icon={<Receipt className="h-5 w-5" />} label="Records" tone="violet" onClick={() => onGo('transactions')} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Today" subtitle="Money moved and notes saved today." action={<button type="button" onClick={() => onGo('daily')} className="cursor-pointer rounded-xl border border-[#DEE5E9] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#66727B] hover:border-[#0F766E] hover:text-[#0F766E]">Daily records</button>}>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#F2DFC8] bg-[#FFF8F0] px-4 py-3">
              <p className={micro}>Spent today</p>
              <p className="mt-1.5 text-2xl font-extrabold tracking-[-0.02em] tabular-nums text-[#182126]">{formatPKR(todaySpent)}</p>
              <p className="mt-1 text-[11px] text-[#9A6B3F]">{todayTx.filter(t => t.type === 'expense').length} money out entries</p>
            </div>
            <div className="rounded-2xl border border-[#CFE8D8] bg-[#F1FBF5] px-4 py-3">
              <p className={micro}>Received today</p>
              <p className="mt-1.5 text-2xl font-extrabold tracking-[-0.02em] tabular-nums text-[#1E7A45]">{formatPKR(todayIn)}</p>
              <p className="mt-1 text-[11px] text-[#4B7E63]">{todayTx.filter(t => t.type === 'income').length} money in entries</p>
            </div>
          </div>
          {todayTx.length === 0 ? (
            <Empty text="Nothing recorded today yet. Add your first money in or money out entry." action={<button type="button" onClick={() => onQuickAdd('expense')} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#115E59]"><Plus className="h-4 w-4" /> Add today's record</button>} />
          ) : (
            <div className="space-y-2">{todayTx.slice(0, 4).map((t) => <MiniTxRow key={t.id} tx={t} onPreviewPhoto={onPreviewPhoto} />)}</div>
          )}
        </Card>

        <Card title="Ayaan, Suhana & Laiba" subtitle={`Today's checklist Â· ${formatDate(today)}`} action={<button type="button" onClick={() => onGo('siblings')} className="cursor-pointer rounded-xl border border-[#DEE5E9] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#66727B] hover:border-[#0F766E] hover:text-[#0F766E]">Open</button>}>
          <div className="space-y-3">
            {SIBLINGS.map((person) => {
              const row = state.siblingPayments.find((p) => p.date === today && p.person === person);
              const given = !!row?.given;
              return (
                <button key={person} type="button" onClick={() => onToggleSibling(person, today, row?.amount || 0)} className={cn('flex w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition', given ? 'border-[#BFE8CD] bg-[#F2FBF5]' : 'border-[#E6EBEE] bg-[#FAFBFC] hover:border-[#D5DEE2]')}>
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-full', given ? 'bg-[#2E9B5A] text-white' : 'border border-[#D2DADF] bg-white text-[#A6B0B7]')}>{given ? <CheckCircle className="h-4 w-4" weight="fill" /> : <Circle className="h-4 w-4" />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#182126]">{person.charAt(0) + person.slice(1).toLowerCase()}</p>
                    <p className="text-[11px] text-[#7C8790]">{given ? `Given${row?.amount ? ` Â· ${formatPKR(row.amount)}` : ''}` : 'Not marked yet'}</p>
                  </div>
                  <Pill tone={given ? 'green' : 'amber'}>{given ? 'Given' : 'Pending'}</Pill>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Card title="Money chart" subtitle="Last 7 days money in vs money out.">
          <FinanceChart transactions={state.transactions} />
        </Card>
        <Card title="Recent activity" subtitle="Your latest money in and money out." action={<button type="button" onClick={() => onGo('transactions')} className="cursor-pointer rounded-xl border border-[#DEE5E9] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#66727B] hover:border-[#0F766E] hover:text-[#0F766E]">View all</button>}>
          {recent.length === 0 ? (
            <Empty text="No transactions yet. Add one to start tracking." action={<button type="button" onClick={() => onQuickAdd('expense')} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#0F766E] px-4 py-2.5 text-[12px] font-bold text-[#0F766E] hover:bg-[#E8F7F5]"><Plus className="h-4 w-4" /> Add first record</button>} />
          ) : (
            <div className="space-y-2">{recent.slice(0, 4).map((t) => <MiniTxRow key={t.id} tx={t} onPreviewPhoto={onPreviewPhoto} />)}</div>
          )}
        </Card>
      </div>
    </div>
  );
}



function FinanceChart({ transactions }: { transactions: Transaction[] }) {
  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2);
    const dayTx = transactions.filter((t) => t.date === iso);
    const income = dayTx.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
    const expense = dayTx.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
    return { iso, label, income, expense };
  });
  const max = Math.max(1, ...days.flatMap(d => [d.income, d.expense]));
  const w = 560; const h = 180; const padX = 28; const padY = 20; const innerW = w - padX*2; const innerH = h - padY*2;
  const group = innerW / days.length;
  const barW = Math.min(18, group/3);
  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="min-w-[320px] w-full h-auto">
        <line x1={padX} y1={h-padY} x2={w-padX} y2={h-padY} stroke="#E6EBEE" />
        {[0,0.5,1].map((p)=>{ const y=padY + innerH*(1-p); const val=Math.round(max*p); return <g key={p}><line x1={padX} y1={y} x2={w-padX} y2={y} stroke="#F0F3F5" /><text x={2} y={y+4} fontSize="9" fill="#9AA5AD">{val}</text></g>; })}
        {days.map((d, i) => {
          const x = padX + i*group + group/2;
          const inH = (d.income/max)*innerH;
          const outH = (d.expense/max)*innerH;
          return (
            <g key={d.iso}>
              <rect x={x-barW-2} y={padY + innerH - inH} width={barW} height={Math.max(0,inH)} rx="4" fill="#2E9B5A" opacity={d.income?0.9:0.15} />
              <rect x={x+2} y={padY + innerH - outH} width={barW} height={Math.max(0,outH)} rx="4" fill="#F59A3A" opacity={d.expense?0.9:0.15} />
              <text x={x} y={h-6} textAnchor="middle" fontSize="10" fill="#7C8790">{d.label}</text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex items-center gap-4 text-[11px] text-[#66727B]">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#2E9B5A]" />Money in</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#F59A3A]" />Money out</span>
        <span className="ml-auto text-[10px] text-[#9AA5AD]">Last 7 days</span>
      </div>
    </div>
  );
}
function DailyRecordsPage({ state, today, onAddNote, onDeleteNote, onPreviewPhoto }: { state: FinanceState; today: string; onAddNote: () => void; onDeleteNote: (id: string) => void; onPreviewPhoto: (src: string) => void; }) {
  const [monthFilter, setMonthFilter] = useState('all');
  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    state.transactions.forEach(t => t.date && set.add(monthKey(t.date)));
    state.dailyNotes.forEach(n => n.date && set.add(monthKey(n.date)));
    set.add(monthKey(today));
    return [...set].sort().reverse();
  }, [state.transactions, state.dailyNotes, today]);

  const days = useMemo(() => {
    const map = new Map<string, { date: string; txs: Transaction[]; notes: DailyNote[] }>();
    const ensure = (date: string) => {
      if (!map.has(date)) map.set(date, { date, txs: [], notes: [] });
      return map.get(date)!;
    };
    state.transactions.forEach(t => { if (t.date) ensure(t.date).txs.push(t); });
    state.dailyNotes.forEach(n => { if (n.date) ensure(n.date).notes.push(n); });
    let arr = [...map.values()].sort((a,b) => b.date.localeCompare(a.date));
    if (monthFilter !== 'all') arr = arr.filter(d => monthKey(d.date) === monthFilter);
    arr.forEach(d => d.txs.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)));
    arr.forEach(d => d.notes.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)));
    return arr;
  }, [state.transactions, state.dailyNotes, monthFilter]);

  return (
    <div className="space-y-5">
      <Card title="Daily timeline" subtitle="Every dayâ€™s statements and updates, saved by date." action={
        <div className="flex flex-wrap gap-2">
          <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="rounded-xl border border-[#DEE5E9] bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#66727B] outline-none focus:border-[#0F766E]">
            <option value="all">All months</option>
            {monthOptions.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <button type="button" onClick={onAddNote} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#182126] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#0F766E]"><Plus className="h-3.5 w-3.5" /> Add daily update</button>
        </div>
      }>
        {days.length === 0 ? <Empty text="No daily records yet. Add a transaction or a daily update." /> : (
          <div className="space-y-5">
            {days.map((day) => {
              const spent = day.txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
              const income = day.txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
              return (
                <div key={day.date} className="rounded-2xl border border-[#E6EBEE] bg-[#FCFDFD] p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF1F3] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-[15px] font-bold text-[#182126]">{formatDateLong(day.date)}</p>
                        {day.date === today ? <Pill tone="teal">Today</Pill> : null}
                      </div>
                      <p className="mt-1 text-[11px] text-[#7C8790]">{day.txs.length} transaction{day.txs.length===1?'':'s'} Â· {day.notes.length} note{day.notes.length===1?'':'s'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-xl bg-[#FFF3E6] px-3 py-2 text-[11px] font-semibold text-[#C96A00]">Out {formatPKR(spent)}</span>
                      <span className="rounded-xl bg-[#EAF8EE] px-3 py-2 text-[11px] font-semibold text-[#1E7A45]">In {formatPKR(income)}</span>
                    </div>
                  </div>

                  {day.notes.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {day.notes.map((n) => (
                        <div key={n.id} className="flex items-start gap-3 rounded-xl bg-[#F6FAFA] px-3 py-3 border border-[#E7EFEF]">
                          <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F7F5] text-[#0F766E]"><NotePencil className="h-4 w-4" /></span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-semibold text-[#182126]">{n.title || 'Daily update'}</p>
                            <p className="mt-0.5 whitespace-pre-wrap text-[12px] leading-relaxed text-[#5F6B73]">{n.note}</p>
                          </div>
                          <button type="button" onClick={() => { if (window.confirm('Delete this note?')) onDeleteNote(n.id); }} className="cursor-pointer rounded-lg p-2 text-[#9AA5AD] hover:bg-[#FDECEC] hover:text-[#C44B4B]"><Trash className="h-4 w-4" /></button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    {day.txs.length === 0 ? <p className="text-[12px] text-[#8A949C]">No transactions recorded for this day.</p> : day.txs.map((t) => (
                      <div key={t.id} className="flex flex-wrap items-start gap-3 rounded-xl border border-[#EDF1F3] bg-white px-3 py-3">
                        <span className={cn('mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg', t.type === 'income' ? 'bg-[#EAF8EE] text-[#1E7A45]' : 'bg-[#FFF3E6] text-[#D96A00]')}>{t.type === 'income' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[13px] font-semibold text-[#182126]">{t.itemName || t.description || CATEGORY_LABELS[t.category]}</p>

                            {t.auditNote ? <Pill tone="teal">Audit note</Pill> : null}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#7C8790]">{CATEGORY_LABELS[t.category]}{t.description ? ` Â· ${t.description}` : ''}</p>
                          {t.auditNote ? <p className="mt-2 rounded-lg bg-[#F6FAFA] px-2.5 py-2 text-[11px] leading-relaxed text-[#56706D]"><span className="font-semibold text-[#0F766E]">Audit: </span>{t.auditNote}</p> : null}
                        </div>
                        {t.photoDataUrl ? <button type="button" onClick={() => onPreviewPhoto(t.photoDataUrl!)} className="h-14 w-14 cursor-pointer overflow-hidden rounded-xl border border-[#E3E8EC] bg-[#F7F9FA] p-0"><img src={t.photoDataUrl} alt="Bought item" className="h-full w-full object-cover" /></button> : null}
                        <p className={cn('tabular-nums text-[13px] font-bold whitespace-nowrap', t.type === 'income' ? 'text-[#1E7A45]' : 'text-[#182126]')}>{t.type === 'income' ? '+' : '-'}{formatPKR(t.amount)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}


function TransactionsPage({ transactions, onAdd, onEdit, onDelete, onPreviewPhoto }: { transactions: Transaction[]; onAdd: () => void; onEdit: (t: Transaction) => void; onDelete: (id: string) => void; onPreviewPhoto: (src: string) => void; }) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TxType>('all');

  const [monthFilter, setMonthFilter] = useState('all');

  const monthOptions = useMemo(() => { const s = new Set<string>(); transactions.forEach(t => s.add(monthKey(t.date))); return [...s].sort().reverse(); }, [transactions]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...transactions].sort((a,b)=>(b.date+b.createdAt).localeCompare(a.date+a.createdAt))
      .filter(t => typeFilter==='all' ? true : t.type===typeFilter)

      .filter(t => monthFilter==='all' ? true : monthKey(t.date)===monthFilter)
      .filter(t => !q || [t.description,t.itemName,t.auditNote,CATEGORY_LABELS[t.category],t.account,t.type,t.amount,t.date].join(' ').toLowerCase().includes(q));
  }, [transactions, query, typeFilter, monthFilter]);

  const totalIn = filtered.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const totalOut = filtered.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);

  return (
    <div className="space-y-5">
      <Card title="All transactions" subtitle="Statements with item details, photos, and separate audit notes." action={<button type="button" onClick={onAdd} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#115E59]"><Plus className="h-3.5 w-3.5" /> Add transaction</button>}>
        <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative"><MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA5AD]" /><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search item, description, audit..." className={`${inputCls} pl-9`} /></div>
          <select value={typeFilter} onChange={(e)=>setTypeFilter(e.target.value as any)} className={inputCls}><option value="all">All types</option><option value="income">Income (money in)</option><option value="expense">Expense (money out)</option></select>
          
          <select value={monthFilter} onChange={(e)=>setMonthFilter(e.target.value)} className={inputCls}><option value="all">All months</option>{monthOptions.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select>
        </div>
        <div className="mb-4 flex flex-wrap gap-3">
          <div className="rounded-xl bg-[#F7F9FA] px-3 py-2"><p className={micro}>Showing</p><p className="mt-0.5 text-sm font-bold text-[#182126]">{filtered.length} <span className="text-[11px] font-medium text-[#7C8790]">entries</span></p></div>
          <div className="rounded-xl bg-[#EAF8EE] px-3 py-2"><p className={micro}>Money in</p><p className="mt-0.5 text-sm font-bold text-[#1E7A45] tabular-nums">{formatPKR(totalIn)}</p></div>
          <div className="rounded-xl bg-[#FFF3E6] px-3 py-2"><p className={micro}>Money out</p><p className="mt-0.5 text-sm font-bold text-[#D96A00] tabular-nums">{formatPKR(totalOut)}</p></div>
        </div>

        {filtered.length === 0 ? <Empty text="No transactions match this filter." /> : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead><tr className="border-b border-[#E8ECEF]">
                <th className={`py-3 pr-3 ${micro}`}>Date</th>
                <th className={`py-3 pr-3 ${micro}`}>Item / description</th>
                <th className={`py-3 pr-3 ${micro}`}>Category</th>
                <th className={`py-3 pr-3 ${micro}`}>Category</th>
                <th className={`py-3 pr-3 ${micro}`}>Audit note</th>
                <th className={`py-3 pr-3 text-right ${micro}`}>Amount</th>
                <th className={`py-3 text-right ${micro}`}>Action</th>
              </tr></thead>
              <tbody className="divide-y divide-[#F0F3F5]">
                {filtered.map((t) => (
                  <tr key={t.id} className="align-top hover:bg-[#FAFBFC]">
                    <td className="py-3 pr-3 whitespace-nowrap text-[12px] text-[#66727B] tabular-nums">{formatDate(t.date)}</td>
                    <td className="py-3 pr-3 text-[12px] text-[#182126]">
                      <div className="flex items-start gap-2">
                        {t.photoDataUrl ? <button type="button" onClick={() => onPreviewPhoto(t.photoDataUrl!)} className="mt-0.5 h-10 w-10 cursor-pointer overflow-hidden rounded-lg border border-[#E3E8EC] bg-[#F7F9FA] p-0"><img src={t.photoDataUrl} alt="" className="h-full w-full object-cover" /></button> : <span className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-lg bg-[#F3F6F8] text-[#9AA5AD]"><ImageSquare className="h-4 w-4" /></span>}
                        <div className="min-w-0 max-w-[320px]">
                          <p className="truncate font-semibold">{t.itemName || t.description || CATEGORY_LABELS[t.category]}</p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#7C8790]">{t.description || 'No description'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-[11px] text-[#66727B]"><span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[t.category] }} />{CATEGORY_LABELS[t.category]}</span></td>
                    <td className="py-3 pr-3 text-[11px] text-[#66727B]">{CATEGORY_LABELS[t.category]}</td>
                    <td className="py-3 pr-3 max-w-[220px]">{t.auditNote ? <p className="line-clamp-2 text-[11px] leading-relaxed text-[#56706D]">{t.auditNote}</p> : <span className="text-[11px] text-[#B2BBC1]">â€”</span>}</td>
                    <td className={cn('py-3 pr-3 text-right tabular-nums text-[12px] font-bold whitespace-nowrap', t.type === 'income' ? 'text-[#1E7A45]' : 'text-[#182126]')}>{t.type === 'income' ? '+' : '-'}{formatPKR(t.amount)}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button type="button" onClick={() => onEdit(t)} className="cursor-pointer rounded-lg border border-[#E3E8EC] px-2.5 py-1.5 text-[10px] font-semibold text-[#66727B] hover:border-[#0F766E] hover:text-[#0F766E]">Edit</button>
                        <button type="button" onClick={() => { if (window.confirm('Delete this transaction? (This will not auto-change your balance.)')) onDelete(t.id); }} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#9AA5AD] hover:bg-[#FDECEC] hover:text-[#C44B4B]"><Trash className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function TransactionModal({ edit, initialType, currentBalance, onClose, onSave }: { edit: Transaction | null; initialType?: TxType; currentBalance: number; onClose: () => void; onSave: (payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }, adjustBalance: boolean) => void; }) {
  const [date, setDate] = useState(edit?.date || todayISO());
  const [type, setType] = useState<TxType>(edit?.type || initialType || 'expense');
  const [amount, setAmount] = useState(edit ? String(edit.amount) : '');
  const [category, setCategory] = useState<TxCategory>(edit?.category || 'household');
  const [itemName, setItemName] = useState(edit?.itemName || '');
  const [description, setDescription] = useState(edit?.description || '');
  const [auditNote, setAuditNote] = useState(edit?.auditNote || '');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(edit?.photoDataUrl);
  const [adjustBalance, setAdjustBalance] = useState(!edit);
  const [showDetails, setShowDetails] = useState(Boolean(edit?.description || edit?.photoDataUrl || edit?.auditNote));
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const onPickPhoto = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 2_500_000) { setError('Image is too large. Please use an image under 2.5 MB.'); return; }
    try {
      const data = await fileToDataUrl(file);
      setPhotoDataUrl(data);
      setError('');
    } catch { setError('Could not read that image.'); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) { setError('Enter an amount greater than 0.'); return; }
    if (!date) { setError('Choose the date for this record.'); return; }
    if (!edit && type === 'expense' && adjustBalance && amt > currentBalance) {
      setError(`Not enough balance. Your balance is ${formatPKR(currentBalance)} but this expense is ${formatPKR(amt)}.`);
      return;
    }
    onSave({ id: edit?.id, date, type, amount: Math.round(amt * 100) / 100, category, itemName: itemName.trim(), description: description.trim(), auditNote: auditNote.trim(), photoDataUrl }, adjustBalance && !edit);
  };

  return (
    <Modal title={edit ? 'Edit record' : 'Add record'} subtitle="Save money in or money out in a few taps." onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-2xl border border-[#E8ECEF] bg-[#FAFBFC] p-4">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setType('expense')} className={cn('min-h-11 cursor-pointer rounded-xl border px-3 py-2.5 text-[12px] font-bold transition', type === 'expense' ? 'border-[#F2C9A8] bg-[#FFF3E6] text-[#C96A00]' : 'border-[#DEE5E9] bg-white text-[#66727B]')}>Money out</button>
            <button type="button" onClick={() => setType('income')} className={cn('min-h-11 cursor-pointer rounded-xl border px-3 py-2.5 text-[12px] font-bold transition', type === 'income' ? 'border-[#BFE8CD] bg-[#F2FBF5] text-[#1E7A45]' : 'border-[#DEE5E9] bg-white text-[#66727B]')}>Money in</button>
          </div>
          <div className="mt-4">
            <label className={`${micro} mb-1.5 block`} htmlFor="tx-amount">Amount</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] font-bold text-[#7C8790]">Rs</span>
              <input id="tx-amount" type="number" min={0} step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputCls} h-14 pl-12 text-[22px] font-extrabold tracking-[-0.02em]`} placeholder="0" required />
            </div>
            <p className="mt-2 text-[11px] text-[#7C8790]">Available balance: <span className={cn('font-semibold', currentBalance < 0 ? 'text-[#C44B4B]' : 'text-[#1E7A45]')}>{formatPKR(currentBalance)}</span></p>
          </div>
        </div>

        <div>
          <label className={`${micro} mb-1.5 block`} htmlFor="tx-date">Date</label>
          <input id="tx-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} required />
        </div>

        <div>
          <span className={`${micro} mb-1.5 block`}>Category</span>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {CATEGORIES.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={cn('shrink-0 cursor-pointer rounded-full border px-3 py-2 text-[11px] font-semibold transition', category === c ? 'border-[#0F766E] bg-[#0F766E] text-white' : 'border-[#DEE5E9] bg-white text-[#66727B]')}>{CATEGORY_LABELS[c]}</button>
            ))}
          </div>
        </div>

        <div>
          <label className={`${micro} mb-1.5 block`} htmlFor="tx-item">What was it for? <span className="normal-case tracking-normal text-[#9AA5AD]">(optional)</span></label>
          <input id="tx-item" value={itemName} onChange={(e) => setItemName(e.target.value)} className={inputCls} placeholder="e.g. Groceries, medicine, school fees" />
        </div>

        <button type="button" onClick={() => setShowDetails((v) => !v)} aria-expanded={showDetails} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#DEE5E9] bg-white px-4 py-3 text-left text-[12px] font-semibold text-[#334049] hover:bg-[#FAFBFC]">
          <span>Description, photo & audit note</span>
          <span className="text-[11px] font-bold text-[#0F766E]">{showDetails ? 'Hide' : 'Add details'}</span>
        </button>

        {showDetails ? (
          <div className="space-y-4 rounded-2xl border border-[#E8ECEF] bg-[#FAFBFC] p-4">
            <div>
              <label className={`${micro} mb-1.5 block`} htmlFor="tx-desc">Description</label>
              <textarea id="tx-desc" value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputCls} min-h-[80px] resize-y`} placeholder="Where did it happen? Add any details you want to remember." />
            </div>
            <div>
              <label className={`${micro} mb-1.5 block`}>Photo <span className="normal-case tracking-normal text-[#9AA5AD]">(optional)</span></label>
              <div className="flex flex-wrap items-center gap-3">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onPickPhoto(e.target.files?.[0])} />
                <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#DEE5E9] bg-white px-3 py-2.5 text-[12px] font-semibold text-[#66727B]"><ImageSquare className="h-4 w-4" /> {photoDataUrl ? 'Change photo' : 'Upload photo'}</button>
                {photoDataUrl ? <button type="button" onClick={() => setPhotoDataUrl(undefined)} className="cursor-pointer text-[11px] font-semibold text-[#C44B4B]">Remove</button> : <span className="text-[11px] text-[#9AA5AD]">JPG/PNG, under 2.5 MB</span>}
              </div>
              {photoDataUrl ? <img src={photoDataUrl} alt="Preview" className="mt-3 max-h-40 rounded-xl border border-[#E3E8EC] bg-white object-contain" /> : null}
            </div>
            <div>
              <label className={`${micro} mb-1.5 block`} htmlFor="tx-audit">Audit note <span className="normal-case tracking-normal text-[#9AA5AD]">(kept separate)</span></label>
              <textarea id="tx-audit" value={auditNote} onChange={(e) => setAuditNote(e.target.value)} className={`${inputCls} min-h-[72px] resize-y border-[#D7E7E5] bg-white`} placeholder="Any audit check or reminder about this record." />
            </div>
            {!edit ? (
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#DEE5E9] bg-white px-3 py-3">
                <input type="checkbox" checked={adjustBalance} onChange={(e) => setAdjustBalance(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0F766E]" />
                <span>
                  <span className="block text-[12px] font-medium text-[#182126]">Update main balance</span>
                  <span className="block text-[11px] text-[#7C8790]">Add or subtract this amount from your main balance.</span>
                </span>
              </label>
            ) : <p className="text-[11px] text-[#7C8790]">Editing won't change balance automatically. Adjust it from Balance page if needed.</p>}
          </div>
        ) : (
          !edit ? <p className="text-[11px] text-[#7C8790]">Your main balance will update automatically. Open details to change this.</p> : null
        )}

        {error ? <p role="alert" className="rounded-xl bg-[#FDECEC] px-3 py-2.5 text-[12px] text-[#C44B4B]">{error}</p> : null}
        <div className="grid grid-cols-[1fr_2fr] gap-2 pt-1 sm:flex sm:justify-end">
          <button type="button" onClick={onClose} className="min-h-11 cursor-pointer rounded-xl border border-[#DEE5E9] px-4 py-2.5 text-[12px] font-semibold text-[#66727B] hover:bg-[#F7F9FA]">Cancel</button>
          <button type="submit" className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#115E59]"><Plus className="h-4 w-4" /> {edit ? 'Save changes' : 'Save record'}</button>
        </div>
      </form>
    </Modal>
  );
}

function SiblingsPage({ payments, today, onToggle, onUpsert, onDelete, onOpenAdd }: { payments: SiblingPayment[]; today: string; onToggle: (person: SiblingName, date: string, defaultAmount: number) => void; onUpsert: (entry: Omit<SiblingPayment, 'id' | 'createdAt'> & { id?: string }) => void; onDelete: (id: string) => void; onOpenAdd: () => void; }) {
  const recent = useMemo(() => [...payments].sort((a,b)=>(b.date+b.createdAt).localeCompare(a.date+a.createdAt)).slice(0, 30), [payments]);
  return (
    <div className="space-y-5">
      <Card title="Ayaan, Suhana & Laiba" subtitle={`Today's checklist · ${formatDate(today)}`} action={<button type="button" onClick={onOpenAdd} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#182126] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#0F766E]"><Plus className="h-3.5 w-3.5" /> Add / edit</button>}>
        <div className="grid gap-3 md:grid-cols-3">
          {SIBLINGS.map((person) => {
            const row = payments.find((p) => p.date === today && p.person === person);
            const given = !!row?.given;
            return (
              <button key={person} type="button" onClick={() => onToggle(person, today, row?.amount || 0)} className={cn('flex w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-4 text-left transition', given ? 'border-[#BFE8CD] bg-[#F2FBF5]' : 'border-[#E6EBEE] bg-[#FAFBFC] hover:border-[#D5DEE2]')}>
                <span className={cn('flex h-8 w-8 items-center justify-center rounded-full', given ? 'bg-[#2E9B5A] text-white' : 'border border-[#D2DADF] bg-white text-[#A6B0B7]')}>{given ? <CheckCircle className="h-4 w-4" weight="fill" /> : <Circle className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#182126]">{person.charAt(0) + person.slice(1).toLowerCase()}</p>
                  <p className="text-[11px] text-[#7C8790]">{given ? `Given${row?.amount ? ` · ${formatPKR(row.amount)}` : ''}` : 'Not marked yet'}</p>
                </div>
                <Pill tone={given ? 'green' : 'amber'}>{given ? 'Given' : 'Pending'}</Pill>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Recent sibling records" subtitle="Latest daily money records for Ayaan, Suhana, and Laiba.">
        {recent.length === 0 ? <Empty text="No sibling records yet." /> : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead><tr className="border-b border-[#E8ECEF]">
                <th className={`py-3 pr-3 ${micro}`}>Date</th>
                <th className={`py-3 pr-3 ${micro}`}>Name</th>
                <th className={`py-3 pr-3 ${micro}`}>Amount</th>
                <th className={`py-3 pr-3 ${micro}`}>Status</th>
                <th className={`py-3 pr-3 ${micro}`}>Note</th>
                <th className={`py-3 ${micro}`}>Action</th>
              </tr></thead>
              <tbody className="divide-y divide-[#F0F3F5]">
                {recent.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3 text-[12px] text-[#66727B] tabular-nums whitespace-nowrap">{formatDate(p.date)}</td>
                    <td className="py-3 pr-3 text-[12px] font-medium text-[#182126]">{p.person.charAt(0) + p.person.slice(1).toLowerCase()}</td>
                    <td className="py-3 pr-3 text-[12px] tabular-nums text-[#182126]">{formatPKR(p.amount)}</td>
                    <td className="py-3 pr-3"><Pill tone={p.given ? 'green' : 'amber'}>{p.given ? 'Given' : 'Pending'}</Pill></td>
                    <td className="py-3 pr-3 text-[12px] text-[#66727B]">{p.note || '—'}</td>
                    <td className="py-3">
                      <button type="button" onClick={() => { if (window.confirm('Delete this sibling record?')) onDelete(p.id); }} className="cursor-pointer rounded-lg p-2 text-[#9AA5AD] hover:bg-[#FDECEC] hover:text-[#C44B4B]" aria-label="Delete"><Trash className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function SiblingModal({ today, onClose, onSave }: { today: string; onClose: () => void; onSave: (entry: Omit<SiblingPayment, 'id' | 'createdAt'>) => void }) {
  const [date, setDate] = useState(today);
  const [person, setPerson] = useState<SiblingName>('AYAAN');
  const [amount, setAmount] = useState('');
  const [given, setGiven] = useState(true);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = amount === '' ? 0 : Number(amount);
    if (!Number.isFinite(amt) || amt < 0) { setError('Enter a valid amount.'); return; }
    onSave({ date, person, amount: Math.round(amt * 100) / 100, given, note: note.trim() });
  };
  return (
    <Modal title="Add / edit sibling record" subtitle="Track daily money given to Ayaan, Suhana, or Laiba." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={`${micro} mb-1.5 block`}>Date</label><input type="date" value={date} onChange={(e)=>setDate(e.target.value)} className={inputCls} required /></div>
          <div><label className={`${micro} mb-1.5 block`}>Person</label><select value={person} onChange={(e)=>setPerson(e.target.value as SiblingName)} className={inputCls}>{SIBLINGS.map(p => <option key={p} value={p}>{p.charAt(0)+p.slice(1).toLowerCase()}</option>)}</select></div>
        </div>
        <div><label className={`${micro} mb-1.5 block`}>Amount (Rs)</label><input type="number" min={0} step="1" value={amount} onChange={(e)=>setAmount(e.target.value)} className={inputCls} placeholder="e.g. 100" /></div>
        <div><label className={`${micro} mb-1.5 block`}>Note (optional)</label><input value={note} onChange={(e)=>setNote(e.target.value)} className={inputCls} placeholder="e.g. lunch money, school" /></div>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E6EBEE] bg-[#FAFBFC] px-3 py-3"><input type="checkbox" checked={given} onChange={(e)=>setGiven(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2E9B5A]" /><span><span className="block text-[12px] font-medium text-[#182126]">Mark as given</span><span className="block text-[11px] text-[#7C8790]">Untick to save as pending.</span></span></label>
        {error ? <p className="rounded-xl bg-[#FDECEC] px-3 py-2.5 text-[12px] text-[#C44B4B]">{error}</p> : null}
        <div className="flex items-center justify-end gap-2 pt-1"><button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-[#DEE5E9] px-4 py-2.5 text-[12px] font-semibold text-[#66727B]">Cancel</button><button type="submit" className="cursor-pointer rounded-xl bg-[#0F766E] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#115E59]">Save record</button></div>
        <p className="text-[11px] text-[#7C8790]">If a record for the same person and date already exists, it will be updated.</p>
      </form>
    </Modal>
  );
}


function AuditPage({ entries, transactions, onAdd, onDelete, onPreviewPhoto }: { entries: AuditEntry[]; transactions: Transaction[]; onAdd: () => void; onDelete: (id: string) => void; onPreviewPhoto: (src: string) => void; }) {
  const [scope, setScope] = useState<'all' | AuditScope>('all');
  const txWithAudit = useMemo(() => transactions.filter(t => (t.auditNote || '').trim().length > 0).sort((a,b)=>(b.date+b.createdAt).localeCompare(a.date+a.createdAt)), [transactions]);
  const sortedEntries = useMemo(() => [...entries].filter(e => scope === 'all' ? true : (e.scope || 'main') === scope).sort((a,b)=>(b.date+b.createdAt).localeCompare(a.date+a.createdAt)), [entries, scope]);
  const scopeLabel = (s?: AuditScope) => s === 'personal' ? 'Personal' : s === 'other' ? 'Other (not in total)' : 'Main';
  const scopeTone = (s?: AuditScope): 'teal' | 'purple' | 'amber' => s === 'personal' ? 'purple' : s === 'other' ? 'amber' : 'teal';

  return (
    <div className="space-y-5">
      <Card title="Audit notes (separate)" subtitle="Keep audit observations separate. Use scope to separate personal/other audits from main balance records." action={<button type="button" onClick={onAdd} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#182126] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#0F766E]"><Plus className="h-3.5 w-3.5" /> Add audit note</button>}>
        <div className="mb-4 flex flex-wrap gap-2">
          {([['all','All'],['main','Main'],['personal','Personal'],['other','Other (not in total)']] as const).map(([id,label]) => (
            <button key={id} type="button" onClick={() => setScope(id as any)} className={cn('cursor-pointer rounded-full border px-3 py-2 text-[11px] font-semibold', scope===id ? 'border-[#0F766E] bg-[#0F766E] text-white' : 'border-[#DEE5E9] bg-white text-[#66727B]')}>{label}</button>
          ))}
        </div>
        {sortedEntries.length === 0 ? <Empty text="No audit notes in this scope yet." /> : (
          <div className="space-y-3">
            {sortedEntries.map((e) => (
              <div key={e.id} className="rounded-2xl border border-[#DCEBE8] bg-[#F8FCFB] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-bold text-[#182126]">{e.title || 'Audit note'}</p>
                      <Pill tone={scopeTone(e.scope)}>{scopeLabel(e.scope)}</Pill>
                      <span className="text-[11px] text-[#7C8790] tabular-nums">{formatDate(e.date)}</span>
                    </div>
                    {e.amount !== undefined ? <p className="mt-1 text-[12px] font-semibold text-[#0F766E] tabular-nums">Amount: {formatPKR(e.amount)}</p> : null}
                  </div>
                  <button type="button" onClick={() => { if (window.confirm('Delete this audit note?')) onDelete(e.id); }} className="cursor-pointer rounded-lg p-2 text-[#9AA5AD] hover:bg-[#FDECEC] hover:text-[#C44B4B]"><Trash className="h-4 w-4" /></button>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-[12px] leading-relaxed text-[#526764]">{e.note}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Audit notes from records" subtitle="These come from transaction records where you added an audit note.">
        {txWithAudit.length === 0 ? <Empty text="No transaction audit notes yet. When adding a record, use the audit note field." /> : (
          <div className="space-y-3">
            {txWithAudit.map((t) => (
              <div key={t.id} className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#EDF1F3] bg-white p-4">
                {t.photoDataUrl ? <button type="button" onClick={() => onPreviewPhoto(t.photoDataUrl!)} className="h-14 w-14 cursor-pointer overflow-hidden rounded-xl border border-[#E3E8EC] p-0"><img src={t.photoDataUrl} alt="" className="h-full w-full object-cover" /></button> : <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#F3F6F8] text-[#9AA5AD]"><Receipt className="h-5 w-5" /></span>}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-[#182126]">{t.itemName || t.description || CATEGORY_LABELS[t.category]}</p>
                    <span className="text-[11px] text-[#7C8790] tabular-nums">{formatDate(t.date)}</span>
                    <Pill tone={t.type === 'income' ? 'green' : 'amber'}>{t.type === 'income' ? 'Income' : 'Expense'}</Pill>
                  </div>
                  <p className="mt-1 text-[11px] text-[#7C8790]">{CATEGORY_LABELS[t.category]} · {formatPKR(t.amount)}</p>
                  <div className="mt-2 rounded-xl bg-[#F8FCFB] border border-[#E3EFED] px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#0F766E]">Audit note</p>
                    <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-[#526764]">{t.auditNote}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function AuditModal({ today, onClose, onSave }: { today: string; onClose: () => void; onSave: (entry: Omit<AuditEntry, 'id' | 'createdAt'>) => void }) {
  const [date, setDate] = useState(today);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [scope, setScope] = useState<AuditScope>('main');
  const [error, setError] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) { setError('Please write an audit note.'); return; }
    const amt = amount === '' ? undefined : Number(amount);
    if (amt !== undefined && (!Number.isFinite(amt) || amt < 0)) { setError('Enter a valid amount.'); return; }
    onSave({ date, title: title.trim(), note: note.trim(), amount: amt, scope });
  };
  return (
    <Modal title="Add audit note" subtitle="Separate audit note (not mixed with normal description)." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={`${micro} mb-1.5 block`}>Date</label><input type="date" value={date} onChange={(e)=>setDate(e.target.value)} className={inputCls} required /></div>
          <div><label className={`${micro} mb-1.5 block`}>Amount (optional)</label><input type="number" min={0} step="1" value={amount} onChange={(e)=>setAmount(e.target.value)} className={inputCls} placeholder="e.g. 500" /></div>
        </div>
        <div>
          <span className={`${micro} mb-1.5 block`}>Audit scope</span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {([['main','Main balance'],['personal','Personal'],['other','Other (not in total)']] as const).map(([id,label]) => (
              <button key={id} type="button" onClick={() => setScope(id as AuditScope)} className={cn('min-h-11 cursor-pointer rounded-xl border px-3 py-2.5 text-[12px] font-semibold', scope===id ? 'border-[#0F766E] bg-[#E8F7F5] text-[#0F766E]' : 'border-[#DEE5E9] bg-white text-[#66727B]')}>{label}</button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-[#7C8790]">Use "Other (not in total)" for audits that should stay separate from the main balance.</p>
        </div>
        <div><label className={`${micro} mb-1.5 block`}>Title</label><input value={title} onChange={(e)=>setTitle(e.target.value)} className={inputCls} placeholder="e.g. Grocery receipt check" /></div>
        <div><label className={`${micro} mb-1.5 block`}>Audit note</label><textarea value={note} onChange={(e)=>setNote(e.target.value)} className={`${inputCls} min-h-[120px] resize-y bg-[#F8FCFB] border-[#D7E7E5]`} placeholder="Write audit details here..." required /></div>
        {error ? <p role="alert" className="rounded-xl bg-[#FDECEC] px-3 py-2.5 text-[12px] text-[#C44B4B]">{error}</p> : null}
        <div className="flex items-center justify-end gap-2 pt-1"><button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-[#DEE5E9] px-4 py-2.5 text-[12px] font-semibold text-[#66727B]">Cancel</button><button type="submit" className="cursor-pointer rounded-xl bg-[#0F766E] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#115E59]">Save audit note</button></div>
      </form>
    </Modal>
  );
}

function DailyNoteModal({ today, onClose, onSave }: { today: string; onClose: () => void; onSave: (entry: Omit<DailyNote, 'id' | 'createdAt'>) => void }) {
  const [date, setDate] = useState(today);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim() && !title.trim()) { setError('Write a title or note.'); return; }
    onSave({ date, title: title.trim(), note: note.trim() });
  };
  return (
    <Modal title="Add daily update" subtitle="Save a daily record/note for this date." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className={`${micro} mb-1.5 block`}>Date</label><input type="date" value={date} onChange={(e)=>setDate(e.target.value)} className={inputCls} required /></div>
        <div><label className={`${micro} mb-1.5 block`}>Title (optional)</label><input value={title} onChange={(e)=>setTitle(e.target.value)} className={inputCls} placeholder="e.g. Market day, salary received..." /></div>
        <div><label className={`${micro} mb-1.5 block`}>Daily update / note</label><textarea value={note} onChange={(e)=>setNote(e.target.value)} className={`${inputCls} min-h-[120px] resize-y`} placeholder="Write what happened today..." /></div>
        {error ? <p className="rounded-xl bg-[#FDECEC] px-3 py-2.5 text-[12px] text-[#C44B4B]">{error}</p> : null}
        <div className="flex items-center justify-end gap-2 pt-1"><button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-[#DEE5E9] px-4 py-2.5 text-[12px] font-semibold text-[#66727B]">Cancel</button><button type="submit" className="cursor-pointer rounded-xl bg-[#0F766E] px-4 py-2.5 text-[12px] font-bold text-white hover:bg-[#115E59]">Save update</button></div>
      </form>
    </Modal>
  );
}

function AccountsPage({ balance, totals, onSet, onAdjust }: { balance: number; totals: any; onSet: (value: number) => void; onAdjust: (delta: number) => void; }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Main balance" value={formatPKR(balance)} detail="Available money" color="#0F766E" icon={<Wallet className="h-5 w-5" />} />
        <Stat label="Total money in" value={formatPKR(totals.income)} detail="All income records" color="#2E9B5A" icon={<TrendUp className="h-5 w-5" />} />
        <Stat label="Total money out" value={formatPKR(totals.expense)} detail="All expense records" color="#FC6A6A" icon={<TrendDown className="h-5 w-5" />} />
      </div>
      <div className="max-w-2xl">
        <BalanceCard value={balance} onSet={onSet} onAdjust={onAdjust} />
      </div>
    </div>
  );
}

function BalanceCard({ value, onSet, onAdjust }: { value: number; onSet: (v: number) => void; onAdjust: (d: number) => void }) {
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'set' | 'add' | 'sub'>('add');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n < 0) return;
    const rounded = Math.round(n * 100) / 100;
    if (mode === 'set') onSet(rounded);
    if (mode === 'add') onAdjust(rounded);
    if (mode === 'sub') onAdjust(-rounded);
    setAmount('');
  };
  return (
    <div className="rounded-2xl border border-[#E3E8EC] bg-white p-5 shadow-card">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]"><Wallet className="h-5 w-5" /></span>
          <div>
            <h3 className="text-sm font-extrabold tracking-[-0.01em] text-[#182126]">Main balance</h3>
            <p className="text-[11px] text-[#7C8790]">The money you currently have</p>
          </div>
        </div>
        <div className="text-right">
          <p className={micro}>Current balance</p>
          <p className={cn('mt-0.5 tabular-nums text-lg font-extrabold tracking-[-0.02em]', value < 0 ? 'text-[#C44B4B]' : 'text-[#182126]')}>{formatPKR(value)}</p>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2">
        {([
          ['add', 'Add money'],
          ['sub', 'Remove money'],
          ['set', 'Set exact'],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setMode(id)} className={cn('cursor-pointer rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition', mode === id ? 'border-[#0F766E] bg-[#E8F7F5] text-[#0F766E]' : 'border-[#DEE5E9] bg-white text-[#66727B] hover:bg-[#FAFBFC]')}>
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <input type="number" min={0} step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} placeholder="Amount (Rs)" />
        <button type="submit" className="shrink-0 cursor-pointer rounded-xl bg-[#0F766E] px-4 py-2.5 text-[11px] font-bold text-white hover:bg-[#115E59]">
          {mode === 'set' ? 'Set' : mode === 'add' ? 'Add' : 'Remove'}
        </button>
      </form>
      {value < 0 ? <p className="mt-3 rounded-xl bg-[#FDECEC] px-3 py-2 text-[11px] text-[#C44B4B]">Balance is negative. Add money in or adjust the balance.</p> : null}
    </div>
  );
}




